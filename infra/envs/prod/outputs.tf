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
