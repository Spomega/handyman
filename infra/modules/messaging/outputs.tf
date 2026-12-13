output "queue_urls" {
  description = "Work queue URLs by name, passed to Lambda."
  value       = { for name, queue in aws_sqs_queue.work : name => queue.url }
}

output "queue_arns" {
  description = "Work queue ARNs by name, for the workers event source mappings and send permissions."
  value       = { for name, queue in aws_sqs_queue.work : name => queue.arn }
}

output "dead_letter_queue_arns" {
  description = "Dead-letter queue ARNs by name, including release-schedules, for alarms."
  value = merge(
    { for name, queue in aws_sqs_queue.dead_letter : name => queue.arn },
    { release-schedules = aws_sqs_queue.schedule_dead_letter.arn },
  )
}

output "dead_letter_queue_names" {
  description = "Dead-letter queue names by name, including release-schedules, for alarms."
  value = merge(
    { for name, queue in aws_sqs_queue.dead_letter : name => queue.name },
    { release-schedules = aws_sqs_queue.schedule_dead_letter.name },
  )
}

output "schedule_group_name" {
  description = "Schedule group the payments function creates release schedules in."
  value       = aws_scheduler_schedule_group.payments.name
}

output "schedule_group_arn" {
  description = "ARN of the schedule group, for the payments function's permissions."
  value       = aws_scheduler_schedule_group.payments.arn
}

output "scheduler_role_arn" {
  description = "Role release schedules run as. The payments function passes it (iam:PassRole) when it creates a schedule."
  value       = aws_iam_role.scheduler.arn
}

output "schedule_dead_letter_queue_arn" {
  description = "Dead-letter queue for release schedules that fail to invoke."
  value       = aws_sqs_queue.schedule_dead_letter.arn
}
