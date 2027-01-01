# Lambda triggers on the users pool (HAN-14):
#
#   pre sign-up        refuses phone numbers from countries not allowed yet,
#                      numbers at a code limit, and sign-ups without the terms
#   custom SMS sender  decrypts each code Cognito generates and sends it
#                      through Arkesel, after counting it against the limits
#   post confirmation  creates the user's profile item (USER#<id> / PROFILE)
#
# Each trigger has its own function and least-privilege role. Code comes from
# backend/src/triggers/<name>, built to backend/dist/cognito-<trigger>.zip.

locals {
  sms_defaults = jsonencode({
    perNumberPerHour = var.sms_limits.per_number_per_hour
    perNumberPerDay  = var.sms_limits.per_number_per_day
    dailyTotal       = var.sms_limits.daily_total
  })

  table_resources = [var.table.arn]

  triggers = {
    pre-sign-up = {
      description = "Checks phone numbers and code limits before sign-up"
      memory_mb   = 256
      environment = { SMS_DEFAULTS = local.sms_defaults }
      statements = [
        { sid = "ReadSettingsAndCounters", actions = ["dynamodb:GetItem", "dynamodb:BatchGetItem"], resources = local.table_resources },
      ]
    }

    sms-sender = {
      description = "Sends Cognito's codes by SMS through Arkesel"
      # Decryption and the first call to Arkesel are faster with more CPU.
      memory_mb = 512
      environment = {
        SMS_DEFAULTS          = local.sms_defaults
        SMS_TEST_NUMBERS_ONLY = tostring(var.sms_test_numbers_only)
        SMS_SENDER_ID         = var.sms_sender_id
        SMS_API_KEY_PARAM     = var.sms_api_key_parameter.name
        CODE_KEY_ARN          = aws_kms_key.sms_codes.arn
      }
      statements = [
        { sid = "ReadSettings", actions = ["dynamodb:GetItem"], resources = local.table_resources },
        { sid = "CountCodes", actions = ["dynamodb:UpdateItem"], resources = local.table_resources },
        { sid = "DecryptCodes", actions = ["kms:Decrypt"], resources = [aws_kms_key.sms_codes.arn] },
        { sid = "ArkeselKey", actions = ["ssm:GetParameter"], resources = [var.sms_api_key_parameter.arn] },
      ]
    }

    post-confirmation = {
      description = "Creates the user's profile after sign-up is confirmed"
      memory_mb   = 256
      environment = {}
      statements = [
        { sid = "WriteProfile", actions = ["dynamodb:PutItem"], resources = local.table_resources },
      ]
    }
  }
}

# ---------------------------------------------------------------------------
# KMS key Cognito encrypts SMS codes with. Cognito uses it through a grant
# made by whoever updates the pool (the Terraform deploy role); the sender's
# role may decrypt with it. Both are allowed by IAM policies, which the key
# policy's account statement permits.
# ---------------------------------------------------------------------------

resource "aws_kms_key" "sms_codes" {
  description             = "Encrypts the codes ${var.name_prefix}-users sends to the custom SMS sender"
  enable_key_rotation     = true
  deletion_window_in_days = 7
  policy                  = data.aws_iam_policy_document.sms_codes_key.json
}

resource "aws_kms_alias" "sms_codes" {
  name          = "alias/${var.name_prefix}-sms-codes"
  target_key_id = aws_kms_key.sms_codes.key_id
}

data "aws_caller_identity" "current" {}
data "aws_region" "current" {}

data "aws_iam_policy_document" "sms_codes_key" {
  statement {
    sid       = "AccountUsesIamPolicies"
    actions   = ["kms:*"]
    resources = ["*"]

    principals {
      type        = "AWS"
      identifiers = ["arn:aws:iam::${data.aws_caller_identity.current.account_id}:root"]
    }
  }
}

# ---------------------------------------------------------------------------
# Functions
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_log_group" "trigger" {
  for_each = local.triggers

  name              = "/aws/lambda/${var.name_prefix}-cognito-${each.key}"
  retention_in_days = var.log_retention_days
}

data "aws_iam_policy_document" "lambda_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "trigger" {
  for_each = local.triggers

  name               = "${var.name_prefix}-cognito-${each.key}"
  description        = "Runs the Handyman Cognito ${each.key} trigger"
  assume_role_policy = data.aws_iam_policy_document.lambda_trust.json
}

data "aws_iam_policy_document" "trigger" {
  for_each = local.triggers

  statement {
    sid       = "Logs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.trigger[each.key].arn}:*"]
  }

  statement {
    sid       = "Tracing"
    actions   = ["xray:PutTraceSegments", "xray:PutTelemetryRecords"]
    resources = ["*"]
  }

  dynamic "statement" {
    for_each = each.value.statements

    content {
      sid       = statement.value.sid
      actions   = statement.value.actions
      resources = statement.value.resources
    }
  }
}

resource "aws_iam_role_policy" "trigger" {
  for_each = local.triggers

  name   = "${each.key}-access"
  role   = aws_iam_role.trigger[each.key].id
  policy = data.aws_iam_policy_document.trigger[each.key].json
}

resource "aws_lambda_function" "trigger" {
  for_each = local.triggers

  function_name    = "${var.name_prefix}-cognito-${each.key}"
  description      = each.value.description
  role             = aws_iam_role.trigger[each.key].arn
  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = "${var.lambda_zip_dir}/cognito-${each.key}.zip"
  source_code_hash = trimspace(file("${var.lambda_zip_dir}/cognito-${each.key}.sha256"))
  memory_size      = each.value.memory_mb
  # Cognito waits at most 5 seconds for the pre sign-up and post confirmation triggers.
  timeout = 5

  environment {
    variables = merge(each.value.environment, {
      APP_ENV                             = var.name_prefix
      TABLE_NAME                          = var.table.name
      NODE_OPTIONS                        = "--enable-source-maps"
      AWS_NODEJS_CONNECTION_REUSE_ENABLED = "1"
    })
  }

  tracing_config {
    mode = "Active"
  }

  logging_config {
    log_format            = "JSON"
    log_group             = aws_cloudwatch_log_group.trigger[each.key].name
    application_log_level = var.log_level
    system_log_level      = "WARN"
  }

  depends_on = [aws_iam_role_policy.trigger]
}

resource "aws_lambda_permission" "cognito" {
  for_each = local.triggers

  statement_id  = "AllowCognitoInvoke"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.trigger[each.key].function_name
  principal     = "cognito-idp.amazonaws.com"
  source_arn    = aws_cognito_user_pool.users.arn
}

# ---------------------------------------------------------------------------
# SNS caller role. Cognito refuses phone_number auto-verification without an
# sms_configuration, even when a custom SMS sender sends every message. The
# role has no permissions on purpose: SMS must go through the custom sender,
# which counts each code against the limits. If Cognito ever fell back to SNS,
# the send would fail instead of going out uncounted. Cognito only checks
# that it can assume the role.
# ---------------------------------------------------------------------------

locals {
  sns_external_id = "${var.name_prefix}-users-sms"
}

data "aws_iam_policy_document" "sns_caller_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["cognito-idp.amazonaws.com"]
    }

    condition {
      test     = "StringEquals"
      variable = "sts:ExternalId"
      values   = [local.sns_external_id]
    }

    condition {
      test     = "StringEquals"
      variable = "aws:SourceAccount"
      values   = [data.aws_caller_identity.current.account_id]
    }
  }
}

resource "aws_iam_role" "sns_caller" {
  name               = "${var.name_prefix}-cognito-sns-caller"
  description        = "Required by Cognito for phone verification; has no permissions, SMS goes through the custom sender"
  assume_role_policy = data.aws_iam_policy_document.sns_caller_trust.json
}

# Cognito calls the SMS sender in the background. Lambda would retry a failed
# call twice, and a retry after a sent SMS would send the code again.
resource "aws_lambda_function_event_invoke_config" "sms_sender" {
  function_name          = aws_lambda_function.trigger["sms-sender"].function_name
  maximum_retry_attempts = 0
}

# ---------------------------------------------------------------------------
# Daily SMS limit: the sender logs SMS_DAILY_LIMIT_REACHED when it stops
# sending. This metric counts those lines; the observability module alarms
# on it and emails staff.
# ---------------------------------------------------------------------------

locals {
  sms_limit_metric = {
    namespace   = "Handyman/Auth"
    metric_name = "SmsDailyLimitReached"
  }
}

resource "aws_cloudwatch_log_metric_filter" "sms_daily_limit" {
  name           = "${var.name_prefix}-sms-daily-limit-reached"
  log_group_name = aws_cloudwatch_log_group.trigger["sms-sender"].name
  pattern        = "\"SMS_DAILY_LIMIT_REACHED\""

  metric_transformation {
    namespace = local.sms_limit_metric.namespace
    name      = local.sms_limit_metric.metric_name
    value     = "1"
    unit      = "Count"
  }
}
