variable "aws_account_id" {
  description = "AWS account Terraform may change. Stops a run against the wrong account. Set with TF_VAR_aws_account_id; kept out of the public repository."
  type        = string

  validation {
    condition     = can(regex("^[0-9]{12}$", var.aws_account_id))
    error_message = "aws_account_id must be a 12-digit AWS account ID."
  }
}

variable "budget_emails" {
  description = "Email addresses that receive AWS Budgets alerts. Set in a git-ignored terraform.tfvars; kept out of the public repository."
  type        = list(string)
  sensitive   = true

  validation {
    condition     = length(var.budget_emails) > 0
    error_message = "Give at least one address for budget alerts."
  }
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

variable "account_trail_name" {
  description = "Existing account-wide CloudTrail trail (home region us-east-1), owned by the capstone project. Bootstrap checks it, it does not manage it."
  type        = string
  default     = "capstone-trail"
}

variable "monthly_budget_usd" {
  description = "Monthly cost budget in USD."
  type        = number
  default     = 20
}

variable "github_subject_prefix" {
  description = "Start of the OIDC subject claim for this repository (immutable form: repo:<owner>@<owner id>/<repo>@<repo id>). Read it with: gh api repos/<owner>/<repo>/actions/oidc/customization/sub."
  type        = string
  default     = "repo:Spomega@3873072/handyman@1475109655"
}
