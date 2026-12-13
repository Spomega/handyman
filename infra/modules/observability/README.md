# observability

Alarms for the things that need a person, and the SNS topic that emails them (architecture section 7). X-Ray tracing is switched on in the `api` module, not here.

## What it creates

- **Alert topic** `<name_prefix>-alerts`, with one email subscription per address in `alert_emails`.
  - Each address gets a confirmation email from AWS and receives nothing until the link in it is clicked.
  - Only CloudWatch alarms named `<name_prefix>-*` in this account may publish to it.
  - Not encrypted: CloudWatch cannot publish to a topic that uses the AWS-managed SNS key, and alarm messages hold no customer data.
- **Alarms**, each notifying the topic on ALARM and on return to OK. Missing data counts as OK.

| Alarm                          | Metric                                                  | Raised when                        |
| ------------------------------ | ------------------------------------------------------- | ---------------------------------- |
| `<prefix>-<module>-errors`     | `AWS/Lambda Errors`, one per function                   | `lambda_errors_threshold` in 5 min |
| `<prefix>-<name>-dead-letters` | `AWS/SQS ApproximateNumberOfMessagesVisible`, per DLQ   | any message                        |
| `<prefix>-failed-releases`     | `Handyman/Payments FailedReleases`, `Environment=<env>` | any failed release                 |
| `<prefix>-http-5xx`            | `AWS/ApiGateway 5xx` for the HTTP API                   | `http_5xx_threshold` in 5 min      |

The failed-releases metric is published by the payments function (HAN-8), for example with the CloudWatch embedded metric format. Until then it has no data. Its namespace, name and dimensions are in the `failed_releases_metric` output.

## Cost

Each alarm watches one metric, at USD 0.10 a month after the free 10 alarm metrics per account. Dev has 13 (8 functions, 3 dead-letter queues, failed releases, 5xx), so about USD 0.30 a month; prod adds 13 more at launch.

## Test an alarm

```sh
aws cloudwatch set-alarm-state --alarm-name handyman-dev-jobs-errors \
  --state-value ALARM --state-reason "Testing the alert email"
```

It returns to OK at the next evaluation, within 5 minutes, and sends a second email.

## Inputs

| Name                      | Description                                | Default  |
| ------------------------- | ------------------------------------------ | -------- |
| `name_prefix`             | Prefix for names                           | required |
| `environment`             | `dev` or `prod`; failed-releases dimension | required |
| `alert_emails`            | Addresses for alarm emails                 | `[]`     |
| `function_names`          | Lambda function names by module            | required |
| `dead_letter_queue_names` | Dead-letter queue names by name            | required |
| `http_api_id`             | HTTP API ID                                | required |
| `lambda_errors_threshold` | Function errors in 5 minutes               | `1`      |
| `http_5xx_threshold`      | HTTP API 5xx responses in 5 minutes        | `5`      |

## Outputs

| Name                     | Description                                      |
| ------------------------ | ------------------------------------------------ |
| `alerts_topic_arn`       | Topic every alarm notifies                       |
| `alarm_names`            | All alarm names                                  |
| `failed_releases_metric` | Where the payments function publishes the metric |
