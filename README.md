# Handyman

Marketplace connecting clients in Ghana with verified tradespeople. This repository holds all the code and infrastructure for the MVP: two Angular web apps, a serverless AWS backend, and the Terraform that builds it.

## Layout

```
handyman/
  frontend/            Angular workspace
    projects/app       Mobile-first installable web app (PWA) for clients and professionals
    projects/admin     Desktop web app for staff
    projects/shared    UI components, API client, sign-in (@handyman/shared)
  backend/             Lambda functions in TypeScript, one per module
    src/modules/<m>/   accounts, professionals, search, jobs, payments, chat, admin, workers
    src/lib/           Shared helpers (routing, HTTP responses)
  packages/contracts   Shared API types, used by frontend and backend (@handyman/contracts)
  infra/               Terraform (HAN-80, HAN-81)
  .github/workflows/   CI now; deploy pipeline in HAN-82
```

npm workspaces link `packages/contracts` into `frontend` and `backend`. There is no monorepo build tool.

## Requirements

- Node.js 24 LTS (see `.nvmrc`). Node 25 works for local development but Angular does not support it.
- npm 11

## Getting started

```sh
npm install
npm start -w frontend                  # app on http://localhost:4200
npm run start:admin -w frontend        # admin on http://localhost:4201
```

## Checks

Run from the repository root. Each one runs in every workspace.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm run format:check   # npm run format to fix
```

CI runs all of these on every pull request. `main` is protected: changes go in by pull request, and the `ci` check must pass.

## Build output

| Command                     | Output                                                     | Deployed to                |
| --------------------------- | ---------------------------------------------------------- | -------------------------- |
| `npm run build -w frontend` | `frontend/dist/app/browser`, `frontend/dist/admin/browser` | S3 behind CloudFront       |
| `npm run build -w backend`  | `backend/dist/<module>.zip`, one per module                | Lambda (Node.js 24, arm64) |

## Documentation

- Handyman MVP Technical Architecture (proposal)
- Handyman Product and System Specification
- Jira project HAN
