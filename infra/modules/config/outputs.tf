output "parameter_names" {
  description = "Full parameter names by short path, passed to Lambda so it knows what to read."
  value       = { for path, parameter in aws_ssm_parameter.secret : path => parameter.name }
}

output "parameter_arns" {
  description = "Parameter ARNs by short path, for function permissions (ssm:GetParameter)."
  value       = { for path, parameter in aws_ssm_parameter.secret : path => parameter.arn }
}
