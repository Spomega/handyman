# messaging

Queues and schedules for work that happens outside a request: payment-provider webhooks, outgoing notifications, and the payment hold and release (architecture section 8).

## What it creates

- **Work queues** (`queues`, by default `payment-events` and `notifications`), each with its own **dead-letter queue**.
  - Visibility timeout is six times `consumer_timeout_seconds`. Long polling is on, and SQS-managed encryption is used.
  - After `max_receive_count` failed attempts a message moves to its dead-letter queue, which keeps it 14 days.
  - The `workers` function consumes these queues with partial batch responses (HAN-81 PR 3).
- **Schedule group** `<name_prefix>-payments`. The payments function creates one schedule per held payment in it at runtime. Terraform never creates per-payment schedules.
- **Scheduler role:** the role those schedules run as.
  - It can invoke only the payments function, and send failures to the release dead-letter queue.
  - Only schedules in this group can assume it (`aws:SourceArn` is the schedule group ARN).
- **Release dead-letter queue** for schedules that cannot invoke the function.
- **Daily release sweep** at 06:00 Accra time. It invokes payments with `{"type":"release-sweep"}`.
  - Created **disabled** until the payments function handles it (HAN-8). Turn it on with `release_sweep_enabled = true`.

The payments function's ARN is built from `payments_function_name`, so this module can be applied before the function exists.

## Inputs

| Name                       | Description                    | Default                               |
| -------------------------- | ------------------------------ | ------------------------------------- |
| `name_prefix`              | Prefix for names               | required                              |
| `payments_function_name`   | Payments Lambda function name  | required                              |
| `queues`                   | Work queue names               | `["payment-events", "notifications"]` |
| `consumer_timeout_seconds` | Consumer function timeout      | `30`                                  |
| `max_receive_count`        | Attempts before dead-lettering | `5`                                   |
| `release_sweep_enabled`    | Turn on the daily sweep        | `false`                               |
| `release_sweep_schedule`   | Sweep schedule expression      | `cron(0 6 * * ? *)`                   |
| `schedule_timezone`        | Sweep time zone                | `Africa/Accra`                        |

## Outputs

| Name                               | Description                                               |
| ---------------------------------- | --------------------------------------------------------- |
| `queue_urls`, `queue_arns`         | Work queues by name                                       |
| `dead_letter_queue_arns`, `_names` | Dead-letter queues by name, including `release-schedules` |
| `schedule_group_name`, `_arn`      | Group for per-payment schedules                           |
| `scheduler_role_arn`               | Role the payments function passes to new schedules        |
| `schedule_dead_letter_queue_arn`   | Dead-letter queue for failed release schedules            |
