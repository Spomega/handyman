output "state_bucket" {
  description = "Bucket that holds every Terraform state file."
  value       = aws_s3_bucket.state.id
}

output "cloudtrail_bucket" {
  description = "Bucket that receives CloudTrail logs."
  value       = aws_s3_bucket.cloudtrail.id
}

output "trail_arn" {
  description = "ARN of the account-wide CloudTrail trail."
  value       = aws_cloudtrail.account.arn
}
