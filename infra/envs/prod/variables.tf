variable "aws_account_id" {
  description = "AWS account Terraform may change. Stops a run against the wrong account. Set with TF_VAR_aws_account_id; kept out of the public repository."
  type        = string

  validation {
    condition     = can(regex("^[0-9]{12}$", var.aws_account_id))
    error_message = "aws_account_id must be a 12-digit AWS account ID."
  }
}

variable "region" {
  description = "Home region for Handyman."
  type        = string
  default     = "eu-west-1"
}

variable "alert_emails" {
  description = "Addresses that get alarm emails. Set in the git-ignored terraform.tfvars; kept out of the public repository."
  type        = list(string)
  default     = []
}
