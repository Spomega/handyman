# api

The backend: one Lambda function per module, the HTTP API in front of them, the WebSocket API for chat, and the queue consumers.

## What it creates

**Functions:** `accounts`, `professionals`, `search`, `jobs`, `payments`, `chat`, `admin` and `workers`, named `<name_prefix>-<module>`.

- Node.js 24 on arm64, from `<lambda_zip_dir>/<module>.zip`. `source_code_hash` is read from `<module>.sha256`, a hash of the files in the zip written by the backend build, so the same code gives the same hash on any machine.
  - `source_code_hash` follows the zip, so a new build deploys without changing the module.
  - Build first: `npm run build -w backend`.
- X-Ray active tracing, JSON logs to `/aws/lambda/<name>` with `log_retention_days` retention, and the same timeout and memory for all.
- Every function gets the same **non-secret** settings as environment variables: the table, the bucket, queue URLs, the schedule group, and the _names_ of the SSM parameters (`PARAM_PAYSTACK_SECRET_KEY`, and so on). Secret values are read from SSM at runtime.

**One IAM role per function**, with only what that module needs (`iam.tf`):

| Module          | Beyond its own logs and X-Ray                                                                                                                                                  |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `accounts`      | Table read/write; add or remove users in `client` / `professional` groups                                                                                                      |
| `professionals` | Table read/write; S3 `professionals/*` and `id-documents/*` (plus the ID-documents key, granted in the key policy)                                                             |
| `search`        | Table **read only**; Google Maps key                                                                                                                                           |
| `jobs`          | Table read/write; S3 `jobs/*`; send to `notifications`; Google Maps key                                                                                                        |
| `payments`      | Table read/write; send to `payment-events` and `notifications`; Paystack key; S3 `receipts/*`; create, read and delete release schedules in its group; pass the scheduler role |
| `chat`          | Table read/write; send to `notifications`; post to WebSocket connections                                                                                                       |
| `admin`         | Table read/write; look up, disable and enable users in the users pool; send to `notifications`                                                                                 |
| `workers`       | Table read/write; consume both work queues; SMS and Paystack keys                                                                                                              |

Table access covers the table and its indexes. No function can scan the table, create or delete tables, or read another module's secrets.

**HTTP API** (`<name_prefix>-http`). Each module except `workers` gets three routes:

- `GET /<module>/health`, with no auth
- `ANY /<module>` and `ANY /<module>/{proxy+}`, requiring a JWT from the users pool, or from the admins pool for `admin`

The function's router matches method and path, so new endpoints need no Terraform change. The API also has:

- CORS for `cors_origins`
- throttling (`throttle_rate`, `throttle_burst`)
- JSON access logs

HTTP APIs do not support X-Ray, so tracing starts at the function.

**WebSocket API** (`<name_prefix>-websocket`, stage `live`): `$connect`, `$disconnect` and `$default` all go to `chat`. Signing in on `$connect` comes with chat (HAN-6).

**Queue consumers:** `workers` reads every work queue in batches of 10 with partial batch responses, at most 5 at a time per queue.

## Inputs

| Name                  | Description                                               | Default  |
| --------------------- | --------------------------------------------------------- | -------- |
| `name_prefix`         | Prefix for names                                          | required |
| `lambda_zip_dir`      | Folder with `<module>.zip` and `<module>.sha256`          | required |
| `cors_origins`        | Origins allowed to call the HTTP API                      | required |
| `users`, `admins`     | Pool endpoint, client id and pool ARN                     | required |
| `table`               | Table name and ARN                                        | required |
| `uploads`             | Bucket name and ARN, ID-documents prefix and key          | required |
| `queues`              | Work queue URLs and ARNs by name                          | required |
| `payments_scheduling` | Schedule group name and ARN, scheduler role               | required |
| `parameters`          | SSM parameter names and ARNs by short path                | required |
| `log_retention_days`  | Log retention                                             | `30`     |
| `memory_mb`           | Function memory                                           | `256`    |
| `timeout_seconds`     | Function timeout; must match messaging's consumer timeout | `30`     |
| `log_level`           | Application log level                                     | `INFO`   |
| `throttle_rate`       | HTTP API steady rate (requests per second)                | `50`     |
| `throttle_burst`      | HTTP API burst                                            | `100`    |

## Outputs

| Name             | Description                  |
| ---------------- | ---------------------------- |
| `http_api_url`   | Base address of the HTTP API |
| `http_api_id`    | HTTP API id, for alarms      |
| `websocket_url`  | WebSocket address            |
| `function_names` | Function names by module     |
| `role_arns`      | Role ARNs by module          |
