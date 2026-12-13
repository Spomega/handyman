variable "path_prefix" {
  description = "Parameter path prefix, for example /handyman/dev."
  type        = string

  validation {
    condition     = can(regex("^/[a-z0-9/_-]+[a-z0-9]$", var.path_prefix))
    error_message = "path_prefix must start with / and not end with /."
  }
}

variable "secrets" {
  description = "Secret parameters to create, as path (under path_prefix) => description. Values are set outside Terraform."
  type        = map(string)
  default = {
    "paystack/secret-key" = "Paystack secret API key"
    "sms/api-key"         = "SMS provider API key"
    "google-maps/api-key" = "Google Maps Platform API key"
  }
}
