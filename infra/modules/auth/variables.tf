variable "name_prefix" {
  description = "Prefix for resource names, for example handyman-dev. Also the start of the hosted sign-in domains, which must be unique in the region."
  type        = string
}

variable "app_url" {
  description = "Address of the client and professional web app. Sign-in redirects back to it."
  type        = string
}

variable "admin_url" {
  description = "Address of the admin console. Admin sign-in redirects back to it."
  type        = string
}

variable "local_dev_urls" {
  description = "Extra sign-in redirect origins for local development, for example http://localhost:4200. Leave empty in prod."
  type        = list(string)
  default     = []
}

variable "deletion_protection" {
  description = "Stops the user pools being deleted. On in prod."
  type        = bool
  default     = false
}

# ---------------------------------------------------------------------------
# Lambda triggers and SMS codes (HAN-14)
# ---------------------------------------------------------------------------

variable "lambda_zip_dir" {
  description = "Folder holding the built trigger zips, cognito-<trigger>.zip (backend/dist). Build with npm run build -w backend before planning."
  type        = string
}

variable "log_retention_days" {
  description = "Days to keep the triggers' logs."
  type        = number
  default     = 30
}

variable "log_level" {
  description = "Application log level for the triggers (DEBUG, INFO, WARN, ERROR)."
  type        = string
  default     = "INFO"
}

variable "table" {
  description = "The DynamoDB table: name and ARN. Triggers read CONFIG / sms, count SMS codes and write the user's profile."
  type = object({
    name = string
    arn  = string
  })
}

variable "sms_api_key_parameter" {
  description = "Parameter Store name and ARN of the Arkesel API key (set outside Terraform)."
  type = object({
    name = string
    arn  = string
  })
}

variable "sms_sender_id" {
  description = "Sender name shown on SMS, registered with Arkesel. At most 11 letters and digits."
  type        = string
  default     = "Handyman"

  validation {
    condition     = can(regex("^[A-Za-z0-9]{1,11}$", var.sms_sender_id))
    error_message = "The sender ID must be 1 to 11 letters and digits."
  }
}

variable "sms_test_numbers_only" {
  description = "Send SMS only to the test numbers in the CONFIG / sms item. On in dev, so testing never costs money by accident."
  type        = bool
  default     = false
}

variable "sms_limits" {
  description = "This environment's default code limits. The CONFIG / sms item overrides them without a deploy."
  type = object({
    per_number_per_hour = number
    per_number_per_day  = number
    daily_total         = number
  })
  default = {
    per_number_per_hour = 3
    per_number_per_day  = 5
    daily_total         = 200
  }
}
