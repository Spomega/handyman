# auth

Sign-in with Amazon Cognito: one user pool for clients and professionals, and a separate one for staff.

There are two pools because Cognito sets MFA per pool, not per group. Staff must use an authenticator app; clients and professionals may.

## What it creates

**Users pool** (`<name_prefix>-users`) for clients and professionals:

- Register and sign in with email or phone number, not case-sensitive. Whichever the user registers with is confirmed by a one-time code.
  - This choice cannot change after the pool exists.
- Groups `client` and `professional`.
- Optional authenticator-app MFA, and recovery by verified email or, for phone users, verified phone number.
- Hosted sign-in domain `<name_prefix>.auth.<region>.amazoncognito.com`.
- App client for the web app: authorization code flow with PKCE and no client secret.
  - Redirects to `<app_url>/auth/callback` and to each of `local_dev_urls`.
  - 60-minute tokens and a 30-day refresh token, with revocation on.

**Admins pool** (`<name_prefix>-admins`) for staff:

- Email sign-in. No self sign-up: accounts are created by an administrator.
- Authenticator-app MFA **required**.
- Stronger password policy (12 characters, all character types). Only an administrator can recover an account.
- Group `admin`, and hosted sign-in domain `<name_prefix>-admin...`.
- App client for the admin console: PKCE, 30-minute tokens and a 12-hour refresh token.

Both pools use Cognito's own email sender, which is free and limited to about 50 emails a day. Production moves to SES before launch.

**Lambda triggers on the users pool** (`triggers.tf`, HAN-14). Each is its own function (`<name_prefix>-cognito-<trigger>`, code in `backend/src/triggers/`) with its own least-privilege role:

- **pre sign-up**: refuses phone numbers from countries not allowed yet (`+233` at launch), numbers at a code limit, and sign-ups without the terms version in `clientMetadata`.
- **custom SMS sender**: Cognito encrypts each code with the module's KMS key (`alias/<name_prefix>-sms-codes`) and hands it to this function. It counts the code against the limits, decrypts it and sends it through Arkesel. No retries, so a failure never sends a code twice. Cognito still requires an SNS `sms_configuration` for phone verification, so the pool names the role `<name_prefix>-cognito-sns-caller`. That role has no permissions: SMS can only go out through the custom sender, and counted.
- **post confirmation**: writes `USER#<id>` / `PROFILE` with the phone or email, `termsAcceptedAt` and `termsVersion`.

SMS settings (allowed country codes, limits, test numbers) are the `CONFIG` / `sms` item in the table, over the environment's `sms_limits`. With `sms_test_numbers_only`, SMS goes only to the item's `testNumbers`. When the daily total is reached, the sender logs `SMS_DAILY_LIMIT_REACHED`; a metric filter counts it (output `sms_limit_metric`) and the observability module alarms on it.

The Arkesel API key is the config module's `sms/api-key` parameter, set outside Terraform.

**Added later:** social sign-in providers (HAN-15), with their secrets kept out of state.

## Inputs

| Name                              | Description                                  | Default     |
| --------------------------------- | -------------------------------------------- | ----------- |
| `name_prefix`                     | Prefix for names and sign-in domains         | required    |
| `app_url`                         | Web app address (sign-in redirect)           | required    |
| `admin_url`                       | Admin console address (sign-in redirect)     | required    |
| `local_dev_urls`                  | Extra redirect origins for local development | `[]`        |
| `deletion_protection`             | Block pool deletion                          | `false`     |
| `lambda_zip_dir`                  | Built trigger zips (`backend/dist`)          | required    |
| `table`                           | DynamoDB table name and ARN                  | required    |
| `sms_api_key_parameter`           | Arkesel key parameter name and ARN           | required    |
| `sms_sender_id`                   | SMS sender name registered with Arkesel      | `Handyman`  |
| `sms_test_numbers_only`           | Send SMS only to the test numbers            | `false`     |
| `sms_limits`                      | Default code limits per number and per day   | 3 / 5 / 200 |
| `log_level`, `log_retention_days` | Trigger logging                              | `INFO`, 30  |

## Outputs

| Name                                                     | Description                               |
| -------------------------------------------------------- | ----------------------------------------- |
| `user_pool_id`, `user_pool_arn`, `user_pool_endpoint`    | Users pool, and its token issuer          |
| `app_client_id`, `user_sign_in_domain`                   | Web app client and hosted sign-in address |
| `admin_pool_id`, `admin_pool_arn`, `admin_pool_endpoint` | Admins pool, and its token issuer         |
| `admin_client_id`, `admin_sign_in_domain`                | Admin client and hosted sign-in address   |
| `trigger_function_names`                                 | Trigger functions, for error alarms       |
| `sms_limit_metric`                                       | Metric for the daily SMS limit alarm      |
