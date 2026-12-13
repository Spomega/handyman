output "environment" {
  description = "Environment this root configuration manages."
  value       = local.environment
}

output "app_url" {
  description = "Address of the client and professional web app."
  value       = module.app_site.url
}

output "app_bucket" {
  description = "Bucket the app build is uploaded to."
  value       = module.app_site.bucket_name
}

output "app_distribution_id" {
  description = "CloudFront distribution of the app, for invalidations."
  value       = module.app_site.distribution_id
}

output "admin_url" {
  description = "Address of the admin console."
  value       = module.admin_site.url
}

output "admin_bucket" {
  description = "Bucket the admin build is uploaded to."
  value       = module.admin_site.bucket_name
}

output "admin_distribution_id" {
  description = "CloudFront distribution of the admin console, for invalidations."
  value       = module.admin_site.distribution_id
}

output "table_name" {
  description = "DynamoDB table."
  value       = module.data.table_name
}

output "uploads_bucket" {
  description = "Bucket for user uploads."
  value       = module.storage.bucket_name
}

output "queue_urls" {
  description = "Work queues by name."
  value       = module.messaging.queue_urls
}

output "schedule_group_name" {
  description = "Schedule group for per-payment release schedules."
  value       = module.messaging.schedule_group_name
}

output "secret_parameter_names" {
  description = "SSM parameters to set by hand with aws ssm put-parameter."
  value       = module.config.parameter_names
}

output "api_url" {
  description = "Base address of the HTTP API."
  value       = module.api.http_api_url
}

output "websocket_url" {
  description = "WebSocket address for chat and live updates."
  value       = module.api.websocket_url
}

output "user_pool_id" {
  description = "Cognito pool for clients and professionals."
  value       = module.auth.user_pool_id
}

output "app_client_id" {
  description = "Cognito app client for the web app (not a secret)."
  value       = module.auth.app_client_id
}

output "user_sign_in_domain" {
  description = "Hosted sign-in address for clients and professionals."
  value       = module.auth.user_sign_in_domain
}

output "admin_pool_id" {
  description = "Cognito pool for staff."
  value       = module.auth.admin_pool_id
}

output "admin_client_id" {
  description = "Cognito app client for the admin console (not a secret)."
  value       = module.auth.admin_client_id
}

output "admin_sign_in_domain" {
  description = "Hosted sign-in address for staff."
  value       = module.auth.admin_sign_in_domain
}

output "alerts_topic_arn" {
  description = "SNS topic that emails alarms."
  value       = module.observability.alerts_topic_arn
}
