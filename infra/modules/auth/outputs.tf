output "user_pool_id" {
  description = "Pool for clients and professionals."
  value       = aws_cognito_user_pool.users.id
}

output "user_pool_arn" {
  description = "ARN of the users pool, for function permissions."
  value       = aws_cognito_user_pool.users.arn
}

output "user_pool_endpoint" {
  description = "Issuer of the users pool's tokens (without https://), for the API's JWT authorizer."
  value       = aws_cognito_user_pool.users.endpoint
}

output "app_client_id" {
  description = "App client for the web app. Not a secret."
  value       = aws_cognito_user_pool_client.app.id
}

output "user_sign_in_domain" {
  description = "Hosted sign-in address for clients and professionals."
  value       = "https://${aws_cognito_user_pool_domain.users.domain}.auth.${aws_cognito_user_pool.users.region}.amazoncognito.com"
}

output "admin_pool_id" {
  description = "Pool for staff."
  value       = aws_cognito_user_pool.admins.id
}

output "admin_pool_arn" {
  description = "ARN of the admins pool, for function permissions."
  value       = aws_cognito_user_pool.admins.arn
}

output "admin_pool_endpoint" {
  description = "Issuer of the admins pool's tokens (without https://), for the API's JWT authorizer."
  value       = aws_cognito_user_pool.admins.endpoint
}

output "admin_client_id" {
  description = "App client for the admin console. Not a secret."
  value       = aws_cognito_user_pool_client.admin.id
}

output "admin_sign_in_domain" {
  description = "Hosted sign-in address for staff."
  value       = "https://${aws_cognito_user_pool_domain.admins.domain}.auth.${aws_cognito_user_pool.admins.region}.amazoncognito.com"
}

output "trigger_function_names" {
  description = "Cognito trigger function names, by a short key (cognito-<trigger>). Each gets an errors alarm."
  value       = { for key, function in aws_lambda_function.trigger : "cognito-${key}" => function.function_name }
}

output "sms_limit_metric" {
  description = "Namespace and name of the metric counted when the daily SMS limit stops codes. Alarmed on in the observability module."
  value       = local.sms_limit_metric
}
