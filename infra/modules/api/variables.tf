variable "name_prefix" {
  description = "Prefix for resource names, for example handyman-dev. Functions are named <name_prefix>-<module>."
  type        = string
}

variable "lambda_zip_dir" {
  description = "Folder holding the built function zips, <module>.zip (backend/dist). Build with npm run build -w backend before planning."
  type        = string
}

variable "log_retention_days" {
  description = "Days to keep function and API access logs."
  type        = number
  default     = 30
}

variable "memory_mb" {
  description = "Memory for every function. CPU scales with it."
  type        = number
  default     = 256
}

variable "timeout_seconds" {
  description = "Timeout for every function. Must match the messaging module's consumer_timeout_seconds."
  type        = number
  default     = 30
}

variable "log_level" {
  description = "Application log level for the functions (DEBUG, INFO, WARN, ERROR)."
  type        = string
  default     = "INFO"
}

variable "cors_origins" {
  description = "Browser origins allowed to call the HTTP API: the app and the admin console."
  type        = list(string)
}

variable "throttle_rate" {
  description = "Steady requests per second allowed across the HTTP API."
  type        = number
  default     = 50
}

variable "throttle_burst" {
  description = "Burst of requests allowed across the HTTP API."
  type        = number
  default     = 100
}

variable "users" {
  description = "Users pool (clients and professionals): JWT issuer endpoint, app client id and pool ARN."
  type = object({
    endpoint  = string
    client_id = string
    pool_arn  = string
  })
}

variable "admins" {
  description = "Admins pool (staff): JWT issuer endpoint, admin client id and pool ARN."
  type = object({
    endpoint  = string
    client_id = string
    pool_arn  = string
  })
}

variable "table" {
  description = "The DynamoDB table: name and ARN."
  type = object({
    name = string
    arn  = string
  })
}

variable "uploads" {
  description = "The uploads bucket: name, ARN, and the ID-documents prefix and KMS key."
  type = object({
    bucket_name          = string
    bucket_arn           = string
    id_documents_prefix  = string
    id_documents_key_arn = string
  })
}

variable "queues" {
  description = "Work queues from the messaging module: URLs and ARNs by name (payment-events, notifications)."
  type = object({
    urls = map(string)
    arns = map(string)
  })
}

variable "payments_scheduling" {
  description = "What the payments function needs to create release schedules: the group name and ARN, and the role schedules run as."
  type = object({
    group_name = string
    group_arn  = string
    role_arn   = string
  })
}

variable "parameters" {
  description = "SSM parameters from the config module: full names and ARNs by short path."
  type = object({
    names = map(string)
    arns  = map(string)
  })
}
