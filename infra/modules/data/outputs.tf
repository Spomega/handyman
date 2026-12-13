output "table_name" {
  description = "Name of the DynamoDB table."
  value       = aws_dynamodb_table.main.name
}

output "table_arn" {
  description = "ARN of the table. Index ARNs are this plus /index/*."
  value       = aws_dynamodb_table.main.arn
}

output "stream_arn" {
  description = "ARN of the table's stream (new and old images), for the stream consumer added in HAN-8."
  value       = aws_dynamodb_table.main.stream_arn
}

output "global_secondary_indexes" {
  description = "Names of the generic GSIs."
  value       = local.gsis
}
