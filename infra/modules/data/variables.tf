variable "name" {
  description = "Table name, for example handyman-dev."
  type        = string
}

variable "deletion_protection" {
  description = "Stops the table being deleted, by Terraform or by hand. On in prod."
  type        = bool
  default     = false
}

variable "global_secondary_index_count" {
  description = "How many generic GSIs to create (GSI1 to GSIn), each keyed GSI<n>PK and GSI<n>SK."
  type        = number
  default     = 3

  validation {
    condition     = var.global_secondary_index_count >= 1 && var.global_secondary_index_count <= 5
    error_message = "Between 1 and 5 GSIs. Each one is billed on every write that touches it."
  }
}
