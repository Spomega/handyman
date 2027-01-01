# CLAUDE.md

Guidance for Claude Code in this repository.

## Project

Handyman is a marketplace in Ghana: clients find verified tradespeople (professionals), agree a quote, and pay through the platform. The money is held for a holding period and then released to the professional, minus commission. Staff verify professionals, resolve disputes and change business settings in an admin console.

The developer is building alone and is studying for the AWS Developer Associate exam (DVA-C02). Choices that use exam-relevant AWS services are intended.

## Sources of truth

- **Architecture:** "Handyman — MVP Technical Architecture (proposal)", a Claude Doc: https://claude.ai/artifact/HJgUd12XtpcmTPi9VajEkX. Read it through the Claude Docs tools, not by fetching the URL.
- **Product specification:** "Handyman — Product & System Specification", a Claude Doc: https://claude.ai/artifact/DssRENadPvshZHQ8PY7rup. It holds the requirements (FR-xxx, NFR-xxx). Section 11 of the specification is replaced by the architecture document.
- **Work items:** Jira project `HAN` on https://spomegasys.atlassian.net (Atlassian MCP). Epics map to features; for example HAN-13 is platform foundations and HAN-8 is payments.

Read the Jira ticket before starting work on it. Each ticket's "Done when" list is the acceptance criteria.

## Agreed decisions (do not reopen without asking)

- **Web only for the MVP.** An installable PWA, not native apps. Capacitor is the later route to the app stores. Live tracking works only while the app is open; on iPhone, web push needs the app installed to the home screen.
- **Angular 22** (current Angular, never AngularJS). One workspace, two apps, one shared library.
- **Serverless AWS:** Cognito, API Gateway HTTP API (+ WebSocket API), Lambda (Node.js 24, TypeScript, arm64), DynamoDB single-table, S3, CloudFront, EventBridge Scheduler, SQS, SES, Systems Manager Parameter Store, CloudWatch, X-Ray. No VPC, no RDS, no servers.
- **Terraform** for all infrastructure. Not CloudFormation, SAM or CDK; those are exam study in a separate repository.
- **One GitHub repository** (public) for code and infrastructure, npm workspaces, no monorepo tool (no Nx, no Turborepo).
- **Paystack** for payments (Mobile Money, card, bank). Money stays in the Paystack balance until payout.
- **Region `eu-west-1`**, pending the data-residency question. `us-east-1` is used only for CloudFront certificates.
- **GitHub Actions** with OpenID Connect to AWS. No long-lived AWS keys anywhere.

## Repository layout

```
frontend/                     Angular workspace (@handyman/frontend)
  projects/app/               Mobile-first PWA for clients and professionals. Selector prefix `app`.
  projects/admin/             Desktop staff console. Selector prefix `adm`.
  projects/shared/            @handyman/shared: ApiClient, AuthService, UI. Selector prefix `hm`.
backend/                      @handyman/backend: Lambda functions
  src/modules/<module>/handler.ts   One Lambda function per module
  src/triggers/<name>/handler.ts    Cognito triggers on the users pool (pre sign-up, SMS sender, post confirmation)
  src/lib/                    router.ts (createModuleHandler), http.ts, health.ts
  scripts/build.mjs           esbuild bundle + zip per module into dist/<module>.zip
packages/contracts/           @handyman/contracts: API types shared by frontend and backend
infra/                        Terraform: bootstrap/, envs/{dev,prod}/, modules/ (HAN-80, HAN-81)
docs/infrastructure/          Infrastructure reference page with diagrams (template.html + build.py -> index.html)
.github/workflows/ci.yml      CI, path-filtered (.github/scripts/changed-areas.sh). Branch protection requires `ci` and `infra`.
.github/workflows/terraform.yml  Manual Terraform plan and apply (OIDC roles in infra/bootstrap/github_oidc.tf).
```

## Commands

Run from the repository root unless noted. Each one runs in every workspace.

```sh
npm install
npm run lint          # ESLint (root config for backend + contracts, angular-eslint in frontend)
npm run typecheck
npm test              # Vitest everywhere (Angular uses the Vitest runner)
npm run build         # Angular dist + Lambda zips
npm run format        # Prettier (format:check in CI)

infra/scripts/deploy-frontend.sh dev  # emergencies only; the Terraform workflow deploys the apps
npm start -w frontend               # app on :4200
npm run start:admin -w frontend     # admin on :4201
npm test -w backend                 # one workspace
cd frontend && npx ng test app --watch=false   # one Angular project
```

Before saying a change is done, run lint, typecheck, test and build for the workspaces it touches.

## Conventions

### General

- TypeScript strict everywhere. Use `import type` for type-only imports (enforced in backend and contracts).
- Prettier: 100 columns, single quotes.
- Any type that crosses the API goes in `packages/contracts` and is imported by both sides. Never duplicate an API type in frontend or backend.
- Contracts is consumed as TypeScript source (no build step). Imports inside it use `.js` extensions (NodeNext).

### Frontend

- Standalone components, signals, `inject()`, `ChangeDetectionStrategy.OnPush`, built-in control flow (`@if`, `@for`). No NgModules.
- Lazy-load every route with `loadComponent`.
- Design tokens (`--hm-*` colours, spacing, sizes, type) live in `projects/shared/src/styles/_tokens.scss`, used by both apps. Never hard-code a colour. Fonts are Manrope (headings) and Inter (body), bundled from `@fontsource-variable` so the PWA works offline.
- Build screens from the shared `hm-` components (`hm-text-field`, `hm-segmented`, `hm-code-field`, `hm-button`, `hm-alert`, `hm-screen-header`, `hm-icon`). The form controls implement signal forms' `FormValueControl`, so bind them with `[formField]`. In development builds, `/dev/ui` shows them all.
- `app` is mobile-first: base styles for small screens, then `min-width` media queries. Touch targets at least 48px.
- Import shared code as `@handyman/shared` and contracts as `@handyman/contracts`. Both map to source in `frontend/tsconfig.json` paths, so there is no library build step.
- The API base URL comes from the `API_BASE_URL` token, set from `src/environments/environment.ts`.
- `AuthService` is a placeholder (role chosen on screen and kept in localStorage) until Cognito sign-in lands in HAN-1. Keep its public API (`role`, `signedIn`, `selectRole`, `signOut`) so callers don't change.
- The service worker runs only in production builds. Test PWA behaviour with `ng build` and a static server, not `ng serve`.
- Unit tests need `NODE_OPTIONS=--no-experimental-webstorage` (already set in the `test` script). Without it, Node 25's built-in localStorage hides jsdom's.

### Backend

- About eight functions, one per module, **not** one per endpoint. Add a route to the module's `createModuleHandler('<module>', { 'GET /jobs/{id}': handler })`. The router matches method and path itself (path parameters arrive as the handler's second argument), so a new endpoint needs no Terraform change. API Gateway only has `ANY /<module>` and `ANY /<module>/{proxy+}` behind the JWT authorizer, plus the public health route.
- Every module answers `GET /<module>/health`.
- `workers` consumes SQS and returns `batchItemFailures` (partial batch responses), so one bad message never blocks the batch.
- Business rules live in Lambda only. The browser never talks to DynamoDB, SQS or providers directly. Files are uploaded straight to S3 with pre-signed URLs.
- The AWS SDK v3 is provided by the Lambda runtime and marked external in the bundle. Add other runtime dependencies to `backend/package.json`.
- Errors are returned as `ApiError` (`{ code, message }`) with a stable upper-snake `code`.

### Data (DynamoDB single table)

- Keys `PK` and `SK` plus 3–4 GSIs. Examples: `USER#<id>`/`PROFILE`, `USER#<id>`/`PRO`, `JOB#<id>`/`META`, `JOB#<id>`/`QUOTE#<n>`, `JOB#<id>`/`MSG#<time>`, `JOB#<id>`/`PAY#<id>`, `LEDGER#<yyyy-mm>`/`<time>#<id>`, `CONFIG`/`<name>`, `AUDIT#<yyyy-mm>`/`<time>#<id>`.
- Design the access pattern before adding an item type or index. Admin filters must be backed by an index.
- Job status changes use conditional writes. Payment, job and ledger changes that go together use `TransactWriteItems`.
- The ledger is append-only.
- Business settings (holding period, commission) are `CONFIG` items, and every change is audited.

### Payments (pay, hold, release)

- Paystack webhook → small Lambda verifies the signature → SQS → payments worker.
- The worker marks the payment `HELD` in one transaction and stores `releaseAt` (fixed at payment time). It then creates a one-time EventBridge Scheduler schedule named after the payment id.
- The release function stops if a dispute is open. Otherwise it moves `HELD`→`RELEASING` with a condition, so a duplicate run is harmless. It then transfers with the payment id as the idempotency reference.
- A daily sweep releases anything still `HELD` past `releaseAt` and raises an alarm.
- Per-payment schedules are created at runtime by Lambda, not by Terraform.

### Infrastructure

- Terraform state in S3 with native locking (`use_lockfile`), no DynamoDB lock table. The bucket is `handyman-tfstate-euw1`, created by `infra/bootstrap/`, which also holds the account-wide guardrails: the imported USD 20 budget, and a check that the capstone-owned trail `capstone-trail` is logging (bootstrap must not create a second trail; it would be charged). `dev` and `prod` each have their own state and root folder.
- New infrastructure goes in a module under `infra/modules/`, called from both `infra/envs/dev` and `infra/envs/prod`. Resources that need a CloudFront certificate use the `aws.us_east_1` provider alias.
- The AWS account ID and the budget email stay out of the repository: a git-ignored `terraform.tfvars` in each root (`aws_account_id`, and `budget_emails` in bootstrap). Local runs use `AWS_PROFILE=spomega-login` after `aws login`.
- When a change adds, removes or reroutes infrastructure, update `docs/infrastructure/` in the same pull request (edit `template.html` or the diagrams in `build.py`, run `python3 docs/infrastructure/build.py`, and change the date at the top).
- Before saying an infra change is done, run `terraform fmt -recursive -check`, `terraform validate` in each root, `tflint --recursive` and the Trivy scan (see `infra/README.md`).
- One least-privilege IAM role per Lambda function. Log retention is 30 days.
- No secrets in code, `.tfvars` or state. Provider keys (Paystack, SMS, Google Maps) are Parameter Store values set outside Terraform: the `config` module creates them with write-only `value_wo` placeholders, and real values are set with `aws ssm put-parameter`. Never use `value` or `insecure_value` for a secret.
- Lambda code is referenced as the built zip from `backend/dist/`, so code deploys never need a module change.
- Cost guardrail: AWS Budgets alert at USD 20. Avoid anything with an idle cost (NAT gateway, RDS, provisioned capacity) unless asked.

## Workflow

- `main` is protected. Work on short-lived branches named after the ticket (for example `han-71-workspace-setup`) and merge by pull request.
- Start commit messages with the ticket key, for example `HAN-71: Add Angular workspace`.
- Nothing deploys on merge. Terraform plan and apply run only from the manual **Terraform** workflow (`gh workflow run terraform.yml --ref main -f environment=dev -f apply=true`); every apply waits for approval in the GitHub environment and runs only from `main`. Local applies are for emergencies.
- Don't move Jira tickets between statuses or edit them unless asked.
