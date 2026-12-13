# auth

Sign-in with Amazon Cognito: one user pool for clients and professionals, and a separate one for staff.

There are two pools because Cognito sets MFA per pool, not per group. Staff must use an authenticator app; clients and professionals may.

## What it creates

**Users pool** (`<name_prefix>-users`) for clients and professionals:

- Sign in with email or phone number, not case-sensitive. Email is verified automatically.
  - This choice cannot change after the pool exists. Specification question Q-14 (phone vs email) may mean recreating the pool.
- Groups `client` and `professional`.
- Optional authenticator-app MFA, and recovery by verified email.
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

**Added in HAN-1:** social sign-in providers (their secrets kept out of state), Lambda triggers, and SMS codes.

## Inputs

| Name                  | Description                                  | Default  |
| --------------------- | -------------------------------------------- | -------- |
| `name_prefix`         | Prefix for names and sign-in domains         | required |
| `app_url`             | Web app address (sign-in redirect)           | required |
| `admin_url`           | Admin console address (sign-in redirect)     | required |
| `local_dev_urls`      | Extra redirect origins for local development | `[]`     |
| `deletion_protection` | Block pool deletion                          | `false`  |

## Outputs

| Name                                                     | Description                               |
| -------------------------------------------------------- | ----------------------------------------- |
| `user_pool_id`, `user_pool_arn`, `user_pool_endpoint`    | Users pool, and its token issuer          |
| `app_client_id`, `user_sign_in_domain`                   | Web app client and hosted sign-in address |
| `admin_pool_id`, `admin_pool_arn`, `admin_pool_endpoint` | Admins pool, and its token issuer         |
| `admin_client_id`, `admin_sign_in_domain`                | Admin client and hosted sign-in address   |
