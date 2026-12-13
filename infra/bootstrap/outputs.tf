output "state_bucket" {
  description = "Bucket that holds every Terraform state file."
  value       = aws_s3_bucket.state.id
}

output "account_trail" {
  description = "Account-wide CloudTrail trail that bootstrap checks, and whether it is logging."
  value = {
    name       = jsondecode(data.aws_cloudcontrolapi_resource.account_trail.properties).TrailName
    is_logging = jsondecode(data.aws_cloudcontrolapi_resource.account_trail.properties).IsLogging
  }
}

output "budget_name" {
  description = "AWS Budgets budget that holds the cost alert."
  value       = aws_budgets_budget.monthly.name
}
