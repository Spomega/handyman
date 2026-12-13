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
