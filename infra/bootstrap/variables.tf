variable "aws_account_id" {
  description = "AWS account Terraform may change. Stops a run against the wrong account. Set with TF_VAR_aws_account_id; kept out of the public repository."
  type        = string

  validation {
    condition     = can(regex("^[0-9]{12}$", var.aws_account_id))
    error_message = "aws_account_id must be a 12-digit AWS account ID."
  }
}

variable "budget_email" {
  description = "Email address that receives AWS Budgets alerts. Set with TF_VAR_budget_email; kept out of the public repository."
  type        = string
  sensitive   = true
}

variable "region" {
  description = "Home region for Handyman."
  type        = string
  default     = "eu-west-1"
}

variable "state_bucket_name" {
  description = "S3 bucket for every Terraform state file. Must match the bucket in each backend.tf."
  type        = string
  default     = "handyman-tfstate-euw1"
}

variable "cloudtrail_bucket_name" {
  description = "S3 bucket that receives CloudTrail logs."
  type        = string
  default     = "handyman-cloudtrail-euw1"
}

variable "monthly_budget_usd" {
  description = "Monthly cost budget in USD."
  type        = number
  default     = 20
}
