output "alerts_topic_arn" {
  description = "SNS topic every alarm notifies."
  value       = aws_sns_topic.alerts.arn
}

output "alarm_names" {
  description = "Names of all alarms."
  value = concat(
    [for alarm in aws_cloudwatch_metric_alarm.lambda_errors : alarm.alarm_name],
    [for alarm in aws_cloudwatch_metric_alarm.dead_letters : alarm.alarm_name],
    [aws_cloudwatch_metric_alarm.failed_releases.alarm_name, aws_cloudwatch_metric_alarm.http_5xx.alarm_name],
  )
}

output "failed_releases_metric" {
  description = "Namespace, name and dimensions the payments function must publish failed releases under (HAN-8)."
  value       = local.failed_releases
}
