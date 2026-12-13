output "bucket_name" {
  description = "Uploads bucket name, passed to Lambda as UPLOADS_BUCKET."
  value       = aws_s3_bucket.uploads.id
}

output "bucket_arn" {
  description = "Uploads bucket ARN, for function permissions."
  value       = aws_s3_bucket.uploads.arn
}

output "id_documents_prefix" {
  description = "Key prefix for ID documents."
  value       = var.id_documents_prefix
}

output "id_documents_key_arn" {
  description = "KMS key ARN for ID documents. Pre-signed uploads under the prefix must set SSE-KMS with this key."
  value       = aws_kms_key.id_documents.arn
}
