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
