variable "name_prefix" {
  description = "Prefix for resource names, for example handyman-dev."
  type        = string
}

variable "queues" {
  description = "Work queues, each with its own dead-letter queue. The workers function consumes them."
  type        = list(string)
  default     = ["payment-events", "notifications"]
}

variable "consumer_timeout_seconds" {
  description = "Timeout of the function that consumes the queues. The visibility timeout is six times this, as AWS recommends."
  type        = number
  default     = 30
}

variable "max_receive_count" {
  description = "Attempts before a message moves to its dead-letter queue."
  type        = number
  default     = 5
}

variable "payments_function_name" {
  description = "Name of the payments Lambda function. Release schedules invoke it. It may not exist yet; the ARN is built from the name."
  type        = string
}

variable "release_sweep_enabled" {
  description = "Turns on the daily release sweep. Off until the payments function handles it (HAN-8)."
  type        = bool
  default     = false
}

variable "release_sweep_schedule" {
  description = "When the daily release sweep runs, as an EventBridge Scheduler expression."
  type        = string
  default     = "cron(0 6 * * ? *)"
}

variable "schedule_timezone" {
  description = "Time zone for the release sweep."
  type        = string
  default     = "Africa/Accra"
}
