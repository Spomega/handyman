# ---------------------------------------------------------------------------
# Alert topic. Every alarm notifies it when it goes into ALARM and again when
# it returns to OK.
#
# Not encrypted: CloudWatch cannot publish to a topic encrypted with the
# AWS-managed SNS key, and a customer-managed key costs USD 1 a month. Alarm
# messages hold no customer data.
# ---------------------------------------------------------------------------

resource "aws_sns_topic" "alerts" {
  name = "${var.name_prefix}-alerts"
}

data "aws_iam_policy_document" "alerts" {
  statement {
    sid       = "CloudWatchAlarms"
    actions   = ["sns:Publish"]
    resources = [aws_sns_topic.alerts.arn]

    principals {
      type        = "Service"
      identifiers = ["cloudwatch.amazonaws.com"]
    }

    condition {
      test     = "ArnLike"
      variable = "aws:SourceArn"
      values   = ["arn:aws:cloudwatch:${data.aws_region.current.region}:${data.aws_caller_identity.current.account_id}:alarm:${var.name_prefix}-*"]
    }
  }
}

resource "aws_sns_topic_policy" "alerts" {
  arn    = aws_sns_topic.alerts.arn
  policy = data.aws_iam_policy_document.alerts.json
}

resource "aws_sns_topic_subscription" "email" {
  for_each = toset(var.alert_emails)

  topic_arn = aws_sns_topic.alerts.arn
  protocol  = "email"
  endpoint  = each.value
}

data "aws_region" "current" {}
data "aws_caller_identity" "current" {}

locals {
  actions = [aws_sns_topic.alerts.arn]
}

# ---------------------------------------------------------------------------
# Lambda errors: one alarm per function, so the email names the function.
# Each alarm is one alarm metric; a single metric-math alarm over all
# functions would cost the same and say less.
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_metric_alarm" "lambda_errors" {
  for_each = var.function_names

  alarm_name        = "${var.name_prefix}-${each.key}-errors"
  alarm_description = "The ${each.value} function failed ${var.lambda_errors_threshold} or more times in 5 minutes. Check its logs and X-Ray traces."

  namespace   = "AWS/Lambda"
  metric_name = "Errors"
  dimensions  = { FunctionName = each.value }
  statistic   = "Sum"
  period      = 300

  evaluation_periods  = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = var.lambda_errors_threshold
  treat_missing_data  = "notBreaching"

  alarm_actions = local.actions
  ok_actions    = local.actions
}

# ---------------------------------------------------------------------------
# Dead-letter queues: any message means work was given up on (a webhook, a
# notification, or a payment release schedule that could not run).
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_metric_alarm" "dead_letters" {
  for_each = var.dead_letter_queue_names

  alarm_name        = "${var.name_prefix}-${each.key}-dead-letters"
  alarm_description = "The ${each.value} dead-letter queue holds messages. Find out why they failed, then redrive or delete them."

  namespace   = "AWS/SQS"
  metric_name = "ApproximateNumberOfMessagesVisible"
  dimensions  = { QueueName = each.value }
  statistic   = "Maximum"
  period      = 300

  evaluation_periods  = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = 1
  treat_missing_data  = "notBreaching"

  alarm_actions = local.actions
  ok_actions    = local.actions
}

# ---------------------------------------------------------------------------
# Failed releases: a custom metric the payments function publishes (HAN-8)
# when a release or the daily sweep cannot pay a professional. Until then the
# metric has no data, which counts as OK.
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_metric_alarm" "failed_releases" {
  alarm_name        = "${var.name_prefix}-failed-releases"
  alarm_description = "A held payment could not be released to the professional. Check the payments function logs and the Paystack transfer."

  namespace   = local.failed_releases.namespace
  metric_name = local.failed_releases.metric_name
  dimensions  = local.failed_releases.dimensions
  statistic   = "Sum"
  period      = 300

  evaluation_periods  = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = 1
  treat_missing_data  = "notBreaching"

  alarm_actions = local.actions
  ok_actions    = local.actions
}

locals {
  failed_releases = {
    namespace   = "Handyman/Payments"
    metric_name = "FailedReleases"
    dimensions  = { Environment = var.environment }
  }
}

# ---------------------------------------------------------------------------
# SMS daily limit: the custom SMS sender stopped sending codes because the
# day's total was reached (HAN-14). It may be fraud (SMS pumping) or real
# growth; staff decide whether to raise the limit in the CONFIG / sms item.
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_metric_alarm" "sms_daily_limit" {
  alarm_name        = "${var.name_prefix}-sms-daily-limit"
  alarm_description = "SMS codes have stopped for today: the daily total was reached. Check the sms-sender logs for unusual numbers, then raise dailyTotal in the CONFIG / sms item if the traffic is real."

  namespace   = var.sms_limit_metric.namespace
  metric_name = var.sms_limit_metric.metric_name
  statistic   = "Sum"
  period      = 300

  evaluation_periods  = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = 1
  treat_missing_data  = "notBreaching"

  alarm_actions = local.actions
  ok_actions    = local.actions
}

# ---------------------------------------------------------------------------
# HTTP API 5xx: errors API Gateway returns, including function crashes and
# timeouts the functions' own error counts may miss.
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_metric_alarm" "http_5xx" {
  alarm_name        = "${var.name_prefix}-http-5xx"
  alarm_description = "The HTTP API returned ${var.http_5xx_threshold} or more 5xx responses in 5 minutes. Check the API access logs."

  namespace   = "AWS/ApiGateway"
  metric_name = "5xx"
  dimensions  = { ApiId = var.http_api_id }
  statistic   = "Sum"
  period      = 300

  evaluation_periods  = 1
  comparison_operator = "GreaterThanOrEqualToThreshold"
  threshold           = var.http_5xx_threshold
  treat_missing_data  = "notBreaching"

  alarm_actions = local.actions
  ok_actions    = local.actions
}
