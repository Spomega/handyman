output "bucket_name" {
  description = "S3 bucket to upload the built site to."
  value       = aws_s3_bucket.site.id
}

output "bucket_arn" {
  description = "ARN of the site bucket, for deploy permissions."
  value       = aws_s3_bucket.site.arn
}

output "distribution_id" {
  description = "CloudFront distribution ID, for cache invalidations."
  value       = aws_cloudfront_distribution.site.id
}

output "distribution_arn" {
  description = "ARN of the CloudFront distribution, for deploy permissions."
  value       = aws_cloudfront_distribution.site.arn
}

output "url" {
  description = "Address the site is served on."
  value       = "https://${local.custom_domain ? var.domain_name : aws_cloudfront_distribution.site.domain_name}"
}
