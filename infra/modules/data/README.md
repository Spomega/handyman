# data

The single DynamoDB table for Handyman (architecture section 5.3).

## What it creates

- **Table** `name` with keys `PK` (hash) and `SK` (range), all strings.
- **Generic GSIs** `GSI1` to `GSI<n>` (3 by default), keyed `GSI<n>PK` and `GSI<n>SK`, projecting all attributes.
  - Item types reuse them for their own access patterns, for example `GSI1` for "jobs by client and date".
  - Add a pattern by writing those attributes on the item, not by adding an index.
- **On-demand capacity:** no idle cost.
- **Point-in-time recovery** on.
- **Stream** with new and old images, for notifications, counters and audit entries. The consumer is added in HAN-8.
- **TTL** on `expiresAt` (epoch seconds).
- **Encryption** with the AWS owned key, which is free.
- **Deletion protection:** set by `deletion_protection`, on in prod.

## Inputs

| Name                           | Description                     | Default  |
| ------------------------------ | ------------------------------- | -------- |
| `name`                         | Table name                      | required |
| `deletion_protection`          | Block deletion                  | `false`  |
| `global_secondary_index_count` | Number of generic GSIs (1 to 5) | `3`      |

## Outputs

| Name                       | Description                                  |
| -------------------------- | -------------------------------------------- |
| `table_name`               | Table name, passed to Lambda as `TABLE_NAME` |
| `table_arn`                | Table ARN; indexes are `<arn>/index/*`       |
| `stream_arn`               | Stream ARN for the stream consumer           |
| `global_secondary_indexes` | GSI names                                    |
