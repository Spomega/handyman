variable "name_prefix" {
  description = "Prefix for resource names, for example handyman-dev."
  type        = string
}

variable "environment" {
  description = "Environment name (dev or prod). Used as the Environment dimension of the custom payment metric."
  type        = string
}

variable "alert_emails" {
  description = "Addresses that get alarm emails. Each must confirm the SNS subscription email. Set in the git-ignored terraform.tfvars."
  type        = list(string)
  default     = []
}

variable "function_names" {
  description = "Lambda function names by module or trigger. Each gets an errors alarm."
  type        = map(string)
}

variable "dead_letter_queue_names" {
  description = "Dead-letter queue names by name. Each gets an alarm when it holds a message."
  type        = map(string)
}

variable "sms_limit_metric" {
  description = "Namespace and name of the metric counted when the daily SMS limit stops codes (auth module)."
  type = object({
    namespace   = string
    metric_name = string
  })
}

variable "http_api_id" {
  description = "ID of the HTTP API. Its 5xx responses get an alarm."
  type        = string
}

variable "lambda_errors_threshold" {
  description = "Function errors in 5 minutes that raise the alarm."
  type        = number
  default     = 1
}

variable "http_5xx_threshold" {
  description = "HTTP API 5xx responses in 5 minutes that raise the alarm."
  type        = number
  default     = 5
}
