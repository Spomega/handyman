# One role per function, with only what that module needs.

data "aws_iam_policy_document" "lambda_trust" {
  statement {
    actions = ["sts:AssumeRole"]

    principals {
      type        = "Service"
      identifiers = ["lambda.amazonaws.com"]
    }
  }
}

resource "aws_iam_role" "function" {
  for_each = local.functions

  name               = "${var.name_prefix}-${each.key}-function"
  description        = "Runs the Handyman ${each.key} function"
  assume_role_policy = data.aws_iam_policy_document.lambda_trust.json
}

locals {
  table_resources = [var.table.arn, "${var.table.arn}/index/*"]

  table_read  = ["dynamodb:GetItem", "dynamodb:BatchGetItem", "dynamodb:Query"]
  table_write = ["dynamodb:PutItem", "dynamodb:UpdateItem", "dynamodb:DeleteItem", "dynamodb:BatchWriteItem", "dynamodb:ConditionCheckItem"]

  # Statements per module, on top of logs and tracing.
  module_statements = {
    accounts = [
      { sid = "Table", actions = concat(local.table_read, local.table_write), resources = local.table_resources },
      { sid = "UserGroups", actions = ["cognito-idp:AdminAddUserToGroup", "cognito-idp:AdminRemoveUserFromGroup", "cognito-idp:AdminListGroupsForUser"], resources = [var.users.pool_arn] },
    ]
    professionals = [
      { sid = "Table", actions = concat(local.table_read, local.table_write), resources = local.table_resources },
      # Certificates, profile photos and ID documents. ID documents also need
      # the KMS key, whose key policy names this role.
      { sid = "Uploads", actions = ["s3:PutObject", "s3:GetObject"], resources = ["${var.uploads.bucket_arn}/professionals/*", "${var.uploads.bucket_arn}/${var.uploads.id_documents_prefix}*"] },
    ]
    search = [
      { sid = "TableRead", actions = local.table_read, resources = local.table_resources },
      { sid = "Maps", actions = ["ssm:GetParameter"], resources = [var.parameters.arns["google-maps/api-key"]] },
    ]
    jobs = [
      { sid = "Table", actions = concat(local.table_read, local.table_write), resources = local.table_resources },
      { sid = "JobPhotos", actions = ["s3:PutObject", "s3:GetObject"], resources = ["${var.uploads.bucket_arn}/jobs/*"] },
      { sid = "Notify", actions = ["sqs:SendMessage"], resources = [var.queues.arns["notifications"]] },
      { sid = "Maps", actions = ["ssm:GetParameter"], resources = [var.parameters.arns["google-maps/api-key"]] },
    ]
    payments = [
      { sid = "Table", actions = concat(local.table_read, local.table_write), resources = local.table_resources },
      { sid = "Queues", actions = ["sqs:SendMessage"], resources = [var.queues.arns["payment-events"], var.queues.arns["notifications"]] },
      { sid = "Paystack", actions = ["ssm:GetParameter"], resources = [var.parameters.arns["paystack/secret-key"]] },
      { sid = "Receipts", actions = ["s3:PutObject", "s3:GetObject"], resources = ["${var.uploads.bucket_arn}/receipts/*"] },
      { sid = "ReleaseSchedules", actions = ["scheduler:CreateSchedule", "scheduler:GetSchedule", "scheduler:DeleteSchedule"], resources = ["arn:aws:scheduler:${data.aws_region.current.region}:${data.aws_caller_identity.current.account_id}:schedule/${var.payments_scheduling.group_name}/*"] },
      { sid = "PassSchedulerRole", actions = ["iam:PassRole"], resources = [var.payments_scheduling.role_arn] },
    ]
    chat = [
      { sid = "Table", actions = concat(local.table_read, local.table_write), resources = local.table_resources },
      { sid = "Notify", actions = ["sqs:SendMessage"], resources = [var.queues.arns["notifications"]] },
    ]
    admin = [
      { sid = "Table", actions = concat(local.table_read, local.table_write), resources = local.table_resources },
      { sid = "ManageUsers", actions = ["cognito-idp:AdminGetUser", "cognito-idp:ListUsers", "cognito-idp:ListUsersInGroup", "cognito-idp:AdminDisableUser", "cognito-idp:AdminEnableUser", "cognito-idp:AdminListGroupsForUser"], resources = [var.users.pool_arn] },
      { sid = "Notify", actions = ["sqs:SendMessage"], resources = [var.queues.arns["notifications"]] },
    ]
    workers = [
      { sid = "Table", actions = concat(local.table_read, local.table_write), resources = local.table_resources },
      { sid = "ConsumeQueues", actions = ["sqs:ReceiveMessage", "sqs:DeleteMessage", "sqs:GetQueueAttributes", "sqs:ChangeMessageVisibility"], resources = values(var.queues.arns) },
      { sid = "Sms", actions = ["ssm:GetParameter"], resources = [var.parameters.arns["sms/api-key"]] },
      { sid = "Paystack", actions = ["ssm:GetParameter"], resources = [var.parameters.arns["paystack/secret-key"]] },
    ]
  }
}

data "aws_iam_policy_document" "function" {
  for_each = local.functions

  statement {
    sid       = "Logs"
    actions   = ["logs:CreateLogStream", "logs:PutLogEvents"]
    resources = ["${aws_cloudwatch_log_group.function[each.key].arn}:*"]
  }

  statement {
    sid       = "Tracing"
    actions   = ["xray:PutTraceSegments", "xray:PutTelemetryRecords"]
    resources = ["*"]
  }

  dynamic "statement" {
    for_each = local.module_statements[each.key]

    content {
      sid       = statement.value.sid
      actions   = statement.value.actions
      resources = statement.value.resources
    }
  }

  # chat posts messages back to WebSocket connections.
  dynamic "statement" {
    for_each = each.key == "chat" ? [1] : []

    content {
      sid       = "WebSocketConnections"
      actions   = ["execute-api:ManageConnections"]
      resources = ["${aws_apigatewayv2_api.websocket.execution_arn}/${aws_apigatewayv2_stage.websocket.name}/POST/@connections/*"]
    }
  }
}

resource "aws_iam_role_policy" "function" {
  for_each = local.functions

  name   = "${each.key}-access"
  role   = aws_iam_role.function[each.key].id
  policy = data.aws_iam_policy_document.function[each.key].json
}
