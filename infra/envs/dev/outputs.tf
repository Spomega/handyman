output "environment" {
  description = "Environment this root configuration manages."
  value       = local.environment
}

output "name_prefix" {
  description = "Prefix for resource names in this environment."
  value       = local.name_prefix
}

output "region" {
  description = "Home region."
  value       = data.aws_region.current.region
}

output "certificate_region" {
  description = "Region the us_east_1 provider alias points at, for CloudFront certificates."
  value       = data.aws_region.us_east_1.region
}
