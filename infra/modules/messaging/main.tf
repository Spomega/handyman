data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

locals {
  payments_function_arn = "arn:aws:lambda:${data.aws_region.current.region}:${data.aws_caller_identity.current.account_id}:function:${var.payments_function_name}"
}

# ---------------------------------------------------------------------------
# Work queues: payment-provider webhooks and outgoing notifications. Each has
# a dead-letter queue that holds failed messages for 14 days for inspection.
# ---------------------------------------------------------------------------

resource "aws_sqs_queue" "dead_letter" {
  for_each = toset(var.queues)

  name                      = "${var.name_prefix}-${each.key}-dlq"
  message_retention_seconds = 1209600 # 14 days, the maximum
  sqs_managed_sse_enabled   = true
}

resource "aws_sqs_queue" "work" {
  for_each = toset(var.queues)

  name                       = "${var.name_prefix}-${each.key}"
  visibility_timeout_seconds = var.consumer_timeout_seconds * 6
  message_retention_seconds  = 345600 # 4 days
  receive_wait_time_seconds  = 20     # long polling
  sqs_managed_sse_enabled    = true

  redrive_policy = jsonencode({
    deadLetterTargetArn = aws_sqs_queue.dead_letter[each.key].arn
    maxReceiveCount     = var.max_receive_count
  })
}

resource "aws_sqs_queue_redrive_allow_policy" "dead_letter" {
  for_each = toset(var.queues)

  queue_url = aws_sqs_queue.dead_letter[each.key].id
  redrive_allow_policy = jsonencode({
    redrivePermission = "byQueue"
    sourceQueueArns   = [aws_sqs_queue.work[each.key].arn]
  })
}

# ---------------------------------------------------------------------------
# Payment hold and release (architecture section 8). The payments function
# creates one schedule per payment in this group at runtime. Terraform
# creates only the group, the role the schedules run as, their dead-letter
# queue and the daily safety sweep.
# ---------------------------------------------------------------------------

resource "aws_scheduler_schedule_group" "payments" {
  name = "${var.name_prefix}-payments"
}

resource "aws_sqs_queue" "schedule_dead_letter" {
  name                      = "${var.name_prefix}-release-schedules-dlq"
  message_retention_seconds = 1209600
  sqs_managed_sse_enabled   = true
}

resource "aws_iam_role" "scheduler" {
  name               = "${var.name_prefix}-release-scheduler"
  description        = "Role EventBridge Scheduler uses to invoke the payments function for payment releases"
  assume_role_policy = data.aws_iam_policy_document.scheduler_trust.json
}

data "aws_iam_policy_document" "scheduler_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["scheduler.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }

    # Scheduler sets aws:SourceArn to the schedule group, not the schedule.
    condition {
      test     = "ArnEquals"
      variable = "aws:SourceArn"
      values   = [aws_scheduler_schedule_group.payments.arn]
    }
  }
}

resource "aws_iam_role_policy" "scheduler" {
  name   = "invoke-payments"
  role   = aws_iam_role.scheduler.id
  policy = data.aws_iam_policy_document.scheduler.json
}

data "aws_iam_policy_document" "scheduler" {
  statement {
    sid       = "InvokePayments"
    actions   = ["lambda:InvokeFunction"]
    resources = [local.payments_function_arn, "${local.payments_function_arn}:*"]
  }

  statement {
    sid       = "SendFailedReleases"
    actions   = ["sqs:SendMessage"]
    resources = [aws_sqs_queue.schedule_dead_letter.arn]
  }
}

# Safety net: once a day, release anything still HELD past its release time.
resource "aws_scheduler_schedule" "release_sweep" {
  name                         = "daily-release-sweep"
  group_name                   = aws_scheduler_schedule_group.payments.name
  description                  = "Releases payments still HELD after their release time and raises an alarm"
  state                        = var.release_sweep_enabled ? "ENABLED" : "DISABLED"
  schedule_expression          = var.release_sweep_schedule
  schedule_expression_timezone = var.schedule_timezone

  flexible_time_window {
    mode = "OFF"
  }

  target {
    arn      = local.payments_function_arn
    role_arn = aws_iam_role.scheduler.arn
    input    = jsonencode({ type = "release-sweep" })

    retry_policy {
      maximum_retry_attempts       = 3
      maximum_event_age_in_seconds = 3600
    }

    dead_letter_config {
      arn = aws_sqs_queue.schedule_dead_letter.arn
    }
  }
}
