# infra

Terraform for all Handyman infrastructure on AWS. Region `eu-west-1`; `us-east-1` only for CloudFront certificates.

For a picture of how the pieces fit together, open [`docs/infrastructure/index.html`](../docs/infrastructure/index.html) in a browser. Keep it up to date when the infrastructure changes.

```
infra/
  bootstrap/      Account-level resources, applied by hand: state bucket, CloudTrail, budget alert
  envs/dev/       Root configuration for dev (its own state file)
  envs/prod/      Root configuration for prod (its own state file)
  modules/        Reusable modules called by the environments (HAN-81)
    frontend_site/  S3 + CloudFront for one Angular app (used for app and admin)
    data/           DynamoDB single table: 3 generic GSIs, PITR, stream, TTL
    storage/        Uploads bucket (pre-signed uploads) and the ID-documents KMS key
    messaging/      SQS queues with dead-letter queues, payment release schedule group and role
    config/         SSM SecureString parameters for provider keys (values set by hand)
    auth/           Cognito user pools: users (clients, professionals) and admins (MFA required)
    api/            Lambda functions (one per module, one role each), HTTP API, WebSocket API
    observability/  Alarms (function errors, dead letters, failed releases, 5xx) and the alert email topic
  scripts/        deploy-frontend.sh: upload the Angular builds and refresh CloudFront
  .tflint.hcl     Lint rules for every root
  .trivyignore.yaml  Security findings accepted on purpose, with reasons
```

## State

Every state file lives in the S3 bucket `handyman-tfstate-euw1`, one key per root:

| Root        | State key                     |
| ----------- | ----------------------------- |
| `bootstrap` | `bootstrap/terraform.tfstate` |
| `envs/dev`  | `envs/dev/terraform.tfstate`  |
| `envs/prod` | `envs/prod/terraform.tfstate` |

The bucket has versioning, encryption (SSE-S3), all public access blocked and HTTPS-only access. Old state versions are kept for 90 days.

Locking uses S3 native locking (`use_lockfile = true`): Terraform writes a `.tflock` object next to the state with a conditional write, so two runs cannot change the same state at once. There is no DynamoDB lock table.

Because dev and prod have separate roots and separate state, a plan in dev never reads or changes prod.

## Prerequisites

- Terraform 1.15 (`required_version = "~> 1.15.0"`) and tflint
- An AWS CLI profile signed in with `aws login`. No long-lived access keys.
- Values kept out of this public repository, in a git-ignored `terraform.tfvars` in each root you run (`*.tfvars` is ignored), or as `TF_VAR_` environment variables:

```hcl
# infra/envs/dev/terraform.tfvars (same for prod)
aws_account_id = "<12-digit account id>"   # guards against the wrong account

# infra/bootstrap/terraform.tfvars
aws_account_id = "<12-digit account id>"
budget_emails  = ["<you@example.com>"]
```

```sh
export AWS_PROFILE=spomega-login
```

## Plan and apply (GitHub Actions)

Terraform runs in the **Terraform** workflow (`.github/workflows/terraform.yml`), and only when started by hand. Nothing is planned or applied on a pull request or a merge.

1. Actions > Terraform > Run workflow. Pick the branch, the environment (`dev` or `prod`) and, from `main` only, tick **apply**.
2. The `plan` job builds the Lambda zips and Angular apps, runs `terraform plan` with the read-only role, and saves the plan and the builds to `s3://handyman-tfstate-euw1/plans/<env>/<run id>/`. The plan, with the account ID and emails removed, goes to the run summary and to the branch's open pull request (one comment per environment, updated on each run).
3. With **apply** ticked, the `apply` job waits for your approval (Review deployments), then applies that saved plan with the environment's deploy role and uploads the Angular builds. If anything changed the state since the plan, Terraform refuses the plan; run the workflow again.

The same from the command line:

```sh
gh workflow run terraform.yml --ref main -f environment=dev -f apply=true
```

The workflow reads the repository secrets `AWS_ACCOUNT_ID` and `ALERT_EMAILS` (comma-separated). Keep them in step with the git-ignored `terraform.tfvars` files, or a local plan and a CI plan will disagree.

## Plan and apply locally (emergencies only)

```sh
aws login --profile spomega-login
cd infra/envs/dev
terraform init
terraform plan -out=dev.tfplan
terraform apply dev.tfplan
```

Build first (`npm run build`): Terraform reads `backend/dist/<module>.zip` and `<module>.sha256`.

## Deploying the web apps

The Terraform workflow's apply job uploads the Angular builds. By hand (emergencies only):

```sh
npm run build -w frontend
AWS_PROFILE=spomega-login infra/scripts/deploy-frontend.sh dev
```

The script reads the bucket and distribution from the environment's Terraform outputs. It uploads with these cache headers:

- Hashed bundles (`main-*.js`, `styles-*.css`): one year, `immutable`.
- Files that keep their name (icons, favicon): one hour.
- `index.html` and the service worker files: `no-cache`.

It then invalidates only the no-cache paths. Dev addresses are in `terraform -chdir=infra/envs/dev output`.

## Backend deploys

Each Lambda function is created from its zip in `backend/dist/`, so new code is deployed by the Terraform workflow's apply. Terraform updates only the functions whose code changed: `source_code_hash` comes from `<module>.sha256`, a hash of the files inside the zip, which is the same on any machine (the zip itself is not, because zlib versions compress differently).

The HTTP API sends `GET /<module>/health` to the function without a token, and `/<module>` and `/<module>/{proxy+}` (any method) through a Cognito JWT authorizer. The `admin` module uses the admins pool; the rest use the users pool. CORS preflights go through separate `OPTIONS` routes with no authorizer.

Prod is wired to the same modules and can be planned from the workflow. It is not applied until launch.

## Secret settings

Provider keys live in SSM Parameter Store under `/handyman/<env>/`. Terraform creates each parameter with a write-only placeholder (`value_wo`), so no value is stored in state, and Terraform never reads a value back. Set the real values by hand:

```sh
aws ssm put-parameter --overwrite --type SecureString \
  --name /handyman/dev/paystack/secret-key --value '<secret>'
```

The names are in `terraform -chdir=infra/envs/dev output secret_parameter_names`.

## Bootstrap (once per AWS account)

Bootstrap creates the bucket its own state is stored in, so the first run uses local state and then moves it into the bucket.

```sh
cd infra/bootstrap
mv backend.tf backend.tf.off          # first run only: no bucket yet
terraform init
terraform apply
mv backend.tf.off backend.tf
terraform init -migrate-state         # answer yes: copies local state into S3
rm terraform.tfstate terraform.tfstate.backup
```

After that, bootstrap is planned and applied like any other root. The state bucket has `prevent_destroy`; removing it is a deliberate, manual job.

Bootstrap also holds the account-wide guardrails, because they exist once per account, not once per environment:

- **AWS Budgets**: the account's existing "My Monthly Cost Budget", imported into Terraform (the `import` block in `budget.tf`) so the account stays within the two free budgets. USD 20 a month, credits and refunds excluded. Emails at 80% of actual spend and when the month is forecast to pass USD 20.
- **CloudTrail**: provided by the existing account trail `capstone-trail` (home region `us-east-1`), which the capstone project owns. Bootstrap does not manage it, because a second trail would be charged. Instead it reads the trail through Cloud Control, and the plan fails if the trail is missing, stopped, or no longer covers every region. If capstone is ever retired, move the trail into bootstrap with an `import` block.

- **GitHub Actions roles** (`github_oidc.tf`, HAN-82): the workflows sign in with OpenID Connect, so GitHub stores no AWS keys. The account's existing GitHub OIDC provider is reused (an account can have only one per URL).

| Role                          | Who can assume it                                 | Permissions                                                                                               |
| ----------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `handyman-github-plan`        | Any branch of this repository                     | `ReadOnlyAccess`, write the state lock and `plans/` in the state bucket, decrypt `/handyman/*` parameters |
| `handyman-github-deploy-dev`  | Jobs in the GitHub environment `dev` (main only)  | `AdministratorAccess`                                                                                     |
| `handyman-github-deploy-prod` | Jobs in the GitHub environment `prod` (main only) | `AdministratorAccess`                                                                                     |

The trust policies match this repository's immutable OIDC subject (`repo:Spomega@3873072/handyman@1475109655:...`), from `gh api repos/Spomega/handyman/actions/oidc/customization/sub`. Both GitHub environments need your approval before a job runs. The plan role decrypts parameters because refreshing a SecureString parameter reads it; only the owner can push branches, and fork pull requests get no OIDC token.

Saved plans under `plans/` in the state bucket expire after 14 days.

## Checks

Run from `infra/`:

```sh
terraform fmt -recursive -check
(cd bootstrap && terraform init -backend=false && terraform validate)
(cd envs/dev && terraform init -backend=false && terraform validate)
(cd envs/prod && terraform init -backend=false && terraform validate)
tflint --init --config "$(pwd)/.tflint.hcl"
tflint --recursive --config "$(pwd)/.tflint.hcl"
trivy config . --severity HIGH,CRITICAL --ignorefile .trivyignore.yaml --skip-dirs '**/.terraform'
```

CI runs the same checks (job `infra`) on every pull request that changes `infra/`. Trivy fails on any HIGH or CRITICAL finding except those accepted in `.trivyignore.yaml`, each with its reason.

## Provider versions

Terraform and the AWS provider are pinned in each root's `versions.tf`. The `.terraform.lock.hcl` files are committed and cover `darwin_arm64` and `linux_amd64`. After changing a provider version, refresh them with:

```sh
terraform providers lock -platform=darwin_arm64 -platform=linux_amd64
```
