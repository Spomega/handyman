# infra

Terraform for all Handyman infrastructure on AWS. Region `eu-west-1`; `us-east-1` only for CloudFront certificates.

```
infra/
  bootstrap/      Account-level resources, applied by hand: state bucket, CloudTrail, budget alert
  envs/dev/       Root configuration for dev (its own state file)
  envs/prod/      Root configuration for prod (its own state file)
  modules/        Reusable modules called by the environments (HAN-81)
  .tflint.hcl     Lint rules for every root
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
- Two values kept out of this public repository, set as environment variables:

```sh
export AWS_PROFILE=spomega-login
export TF_VAR_aws_account_id=<12-digit account id>   # guards against the wrong account
export TF_VAR_budget_email=<you@example.com>          # bootstrap only
```

Or put them in a `terraform.tfvars` in the root you run; `*.tfvars` is git-ignored.

## Plan and apply dev locally

```sh
aws login --profile spomega-login
cd infra/envs/dev
terraform init
terraform plan -out=dev.tfplan
terraform apply dev.tfplan
```

Prod works the same way from `infra/envs/prod`. Once HAN-82 lands, changes are applied by the pipeline: dev on merge to `main`, prod after a manual approval. Local applies are then for emergencies only.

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

- **AWS Budgets**: USD 20 a month. Emails at 80% of actual spend and when the month is forecast to pass USD 20. AWS sends a confirmation email to the address first.
- **CloudTrail**: one trail for management events in every region, with log file validation, written to `handyman-cloudtrail-euw1`. Logs expire after a year.

## Checks

Run from `infra/`:

```sh
terraform fmt -recursive -check
(cd bootstrap && terraform init -backend=false && terraform validate)
(cd envs/dev && terraform init -backend=false && terraform validate)
(cd envs/prod && terraform init -backend=false && terraform validate)
tflint --init --config "$(pwd)/.tflint.hcl"
tflint --recursive --config "$(pwd)/.tflint.hcl"
```

CI runs the same checks on every pull request (job `infra`).

## Provider versions

Terraform and the AWS provider are pinned in each root's `versions.tf`. The `.terraform.lock.hcl` files are committed and cover `darwin_arm64` and `linux_amd64`. After changing a provider version, refresh them with:

```sh
terraform providers lock -platform=darwin_arm64 -platform=linux_amd64
```
