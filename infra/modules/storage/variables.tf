variable "name" {
  description = "Bucket name for uploads, for example handyman-dev-uploads. Must be globally unique."
  type        = string
}

variable "allowed_origins" {
  description = "Browser origins allowed to upload with pre-signed URLs, for example the app's CloudFront address."
  type        = list(string)
}

variable "id_documents_prefix" {
  description = "Key prefix for identity documents. Objects under it must be encrypted with the ID-documents KMS key."
  type        = string
  default     = "id-documents/"
}

variable "id_document_role_arns" {
  description = "IAM roles allowed to encrypt and decrypt ID documents. Only the verification function (professionals) belongs here. Empty until that role exists."
  type        = list(string)
  default     = []
}

variable "incomplete_upload_days" {
  description = "Days before an unfinished multipart upload is cleaned up."
  type        = number
  default     = 2
}
