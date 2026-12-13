data "aws_region" "current" {}
data "aws_caller_identity" "current" {}

locals {
  # Modules reached through the HTTP API, and the pool whose tokens they accept.
  http_modules = {
    accounts      = "users"
    professionals = "users"
    search        = "users"
    jobs          = "users"
    payments      = "users"
    chat          = "users"
    admin         = "admins"
  }

  # Every function, including workers (queues only).
  functions = toset(concat(keys(local.http_modules), ["workers"]))

  # Non-secret settings every function gets. Secrets are read from SSM at
  # runtime; only their names are here.
  environment = merge(
    {
      APP_ENV                             = var.name_prefix
      TABLE_NAME                          = var.table.name
      UPLOADS_BUCKET                      = var.uploads.bucket_name
      ID_DOCUMENTS_PREFIX                 = var.uploads.id_documents_prefix
      ID_DOCUMENTS_KEY_ARN                = var.uploads.id_documents_key_arn
      PAYMENT_EVENTS_QUEUE                = var.queues.urls["payment-events"]
      NOTIFICATIONS_QUEUE                 = var.queues.urls["notifications"]
      RELEASE_SCHEDULE_GROUP              = var.payments_scheduling.group_name
      RELEASE_SCHEDULER_ROLE              = var.payments_scheduling.role_arn
      PAYMENTS_FUNCTION_NAME              = "${var.name_prefix}-payments"
      NODE_OPTIONS                        = "--enable-source-maps"
      AWS_NODEJS_CONNECTION_REUSE_ENABLED = "1"
    },
    { for path, name in var.parameters.names : "PARAM_${upper(replace(replace(path, "/", "_"), "-", "_"))}" => name },
  )
}

# ---------------------------------------------------------------------------
# Functions: one per module, built zips from backend/dist. The build writes a
# hash of each bundle's files to <module>.sha256; a code change changes it, so
# new code deploys without changing this module. (The zip's own hash would
# differ between machines, because zlib versions compress differently.)
# ---------------------------------------------------------------------------

resource "aws_cloudwatch_log_group" "function" {
  for_each = local.functions

  name              = "/aws/lambda/${var.name_prefix}-${each.key}"
  retention_in_days = var.log_retention_days
}

resource "aws_lambda_function" "module" {
  for_each = local.functions

  function_name    = "${var.name_prefix}-${each.key}"
  description      = "Handyman ${each.key} module"
  role             = aws_iam_role.function[each.key].arn
  runtime          = "nodejs24.x"
  architectures    = ["arm64"]
  handler          = "index.handler"
  filename         = "${var.lambda_zip_dir}/${each.key}.zip"
  source_code_hash = trimspace(file("${var.lambda_zip_dir}/${each.key}.sha256"))
  memory_size      = var.memory_mb
  timeout          = var.timeout_seconds

  environment {
    variables = local.environment
  }

  tracing_config {
    mode = "Active"
  }

  logging_config {
    log_format            = "JSON"
    log_group             = aws_cloudwatch_log_group.function[each.key].name
    application_log_level = var.log_level
    system_log_level      = "WARN"
  }

  depends_on = [aws_iam_role_policy.function]
}

# ---------------------------------------------------------------------------
# HTTP API. Each module gets:
#   GET /<module>/health        no auth
#   ANY /<module>               JWT from the module's pool
#   ANY /<module>/{proxy+}      JWT from the module's pool
# The function's own router matches method and path.
# ---------------------------------------------------------------------------

resource "aws_apigatewayv2_api" "http" {
  name          = "${var.name_prefix}-http"
  protocol_type = "HTTP"
  description   = "Handyman HTTP API"

  cors_configuration {
    allow_origins = var.cors_origins
    allow_methods = ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]
    allow_headers = ["authorization", "content-type"]
    max_age       = 3600
  }
}

resource "aws_apigatewayv2_authorizer" "jwt" {
  for_each = {
    users  = var.users
    admins = var.admins
  }

  api_id           = aws_apigatewayv2_api.http.id
  name             = each.key
  authorizer_type  = "JWT"
  identity_sources = ["$request.header.Authorization"]

  jwt_configuration {
    issuer   = "https://${each.value.endpoint}"
    audience = [each.value.client_id]
  }
}

resource "aws_apigatewayv2_integration" "module" {
  for_each = local.http_modules

  api_id                 = aws_apigatewayv2_api.http.id
  integration_type       = "AWS_PROXY"
  integration_uri        = aws_lambda_function.module[each.key].invoke_arn
  payload_format_version = "2.0"
}

resource "aws_apigatewayv2_route" "health" {
  for_each = local.http_modules

  api_id    = aws_apigatewayv2_api.http.id
  route_key = "GET /${each.key}/health"
  target    = "integrations/${aws_apigatewayv2_integration.module[each.key].id}"
}

resource "aws_apigatewayv2_route" "module" {
  for_each = merge([
    for module, pool in local.http_modules : {
      "${module}-root"  = { module = module, pool = pool, path = "/${module}" }
      "${module}-proxy" = { module = module, pool = pool, path = "/${module}/{proxy+}" }
    }
  ]...)

  api_id             = aws_apigatewayv2_api.http.id
  route_key          = "ANY ${each.value.path}"
  target             = "integrations/${aws_apigatewayv2_integration.module[each.value.module].id}"
  authorization_type = "JWT"
  authorizer_id      = aws_apigatewayv2_authorizer.jwt[each.value.pool].id
}

# Browsers send a CORS preflight (OPTIONS) without a token. Without these
# routes it would match the JWT-protected ANY routes and get 401, and every
# signed-in call from the app would fail. API Gateway picks the most specific
# path first and then the exact method over ANY, so each protected path gets
# its own OPTIONS route, with no authorization. The route sends the preflight
# to the module's function, which answers 204 (see backend router.ts), and
# API Gateway adds the CORS headers for allowed origins.
resource "aws_apigatewayv2_route" "preflight" {
  for_each = aws_apigatewayv2_route.module

  api_id    = aws_apigatewayv2_api.http.id
  route_key = replace(each.value.route_key, "ANY ", "OPTIONS ")
  target    = each.value.target
}

resource "aws_cloudwatch_log_group" "http_access" {
  name              = "/aws/apigateway/${var.name_prefix}-http"
  retention_in_days = var.log_retention_days
}

resource "aws_apigatewayv2_stage" "http" {
  api_id      = aws_apigatewayv2_api.http.id
  name        = "$default"
  auto_deploy = true

  default_route_settings {
    throttling_rate_limit  = var.throttle_rate
    throttling_burst_limit = var.throttle_burst
  }

  access_log_settings {
    destination_arn = aws_cloudwatch_log_group.http_access.arn
    format = jsonencode({
      requestId      = "$context.requestId"
      time           = "$context.requestTime"
      routeKey       = "$context.routeKey"
      path           = "$context.path"
      status         = "$context.status"
      latencyMs      = "$context.responseLatency"
      integrationErr = "$context.integrationErrorMessage"
      authorizerErr  = "$context.authorizer.error"
      ip             = "$context.identity.sourceIp"
    })
  }
}

resource "aws_lambda_permission" "http" {
  for_each = local.http_modules

  statement_id  = "AllowHttpApi"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.module[each.key].function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.http.execution_arn}/*/*"
}

# ---------------------------------------------------------------------------
# WebSocket API for chat, live location and status changes. All routes go to
# the chat function. Signing in on $connect is added with chat (HAN-6).
# ---------------------------------------------------------------------------

resource "aws_apigatewayv2_api" "websocket" {
  name                       = "${var.name_prefix}-websocket"
  protocol_type              = "WEBSOCKET"
  description                = "Handyman WebSocket API"
  route_selection_expression = "$request.body.action"
}

resource "aws_apigatewayv2_integration" "websocket" {
  api_id           = aws_apigatewayv2_api.websocket.id
  integration_type = "AWS_PROXY"
  integration_uri  = aws_lambda_function.module["chat"].invoke_arn
}

resource "aws_apigatewayv2_route" "websocket" {
  for_each = toset(["$connect", "$disconnect", "$default"])

  api_id    = aws_apigatewayv2_api.websocket.id
  route_key = each.key
  target    = "integrations/${aws_apigatewayv2_integration.websocket.id}"
}

resource "aws_apigatewayv2_stage" "websocket" {
  api_id      = aws_apigatewayv2_api.websocket.id
  name        = "live"
  auto_deploy = true

  default_route_settings {
    throttling_rate_limit  = var.throttle_rate
    throttling_burst_limit = var.throttle_burst
  }
}

resource "aws_lambda_permission" "websocket" {
  statement_id  = "AllowWebSocketApi"
  action        = "lambda:InvokeFunction"
  function_name = aws_lambda_function.module["chat"].function_name
  principal     = "apigateway.amazonaws.com"
  source_arn    = "${aws_apigatewayv2_api.websocket.execution_arn}/*/*"
}

# ---------------------------------------------------------------------------
# Queue consumers: workers reads every work queue and reports partial batch
# failures, so one bad message does not hold up the rest.
# ---------------------------------------------------------------------------

resource "aws_lambda_event_source_mapping" "workers" {
  for_each = var.queues.arns

  event_source_arn        = each.value
  function_name           = aws_lambda_function.module["workers"].arn
  batch_size              = 10
  function_response_types = ["ReportBatchItemFailures"]

  scaling_config {
    maximum_concurrency = 5
  }
}
