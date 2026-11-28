# infra

Terraform for the whole AWS stack. Empty until these tickets land:

- **HAN-80**: remote state (`infra/bootstrap/`) and the `dev` and `prod` environments (`infra/envs/`)
- **HAN-81**: reusable modules (`infra/modules/`)
- **HAN-82**: the plan and apply pipeline in `.github/workflows/`

Lambda code is deployed from the zips built by `npm run build -w backend` (`backend/dist/<module>.zip`).
The Angular apps are deployed from `frontend/dist/app/browser` and `frontend/dist/admin/browser`.
