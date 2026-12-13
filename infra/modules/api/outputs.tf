output "http_api_url" {
  description = "Base address of the HTTP API. Health check: <url>/<module>/health."
  value       = aws_apigatewayv2_stage.http.invoke_url
}

output "http_api_id" {
  description = "HTTP API id, for alarms."
  value       = aws_apigatewayv2_api.http.id
}

output "websocket_url" {
  description = "Address the browser opens a WebSocket to."
  value       = aws_apigatewayv2_stage.websocket.invoke_url
}

output "function_names" {
  description = "Function names by module."
  value       = { for module, function in aws_lambda_function.module : module => function.function_name }
}

output "role_arns" {
  description = "Function role ARNs by module. The storage module gives the professionals role use of the ID-documents key."
  value       = { for module, role in aws_iam_role.function : module => role.arn }
}
