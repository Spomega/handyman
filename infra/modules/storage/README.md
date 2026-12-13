# storage

Files that users upload: job photos, receipts, certificates and ID documents.

## What it creates

- **Uploads bucket** `name`:
  - Private, ACLs disabled, SSE-S3 by default, HTTPS only, versioned.
  - CORS lets the `allowed_origins` upload with pre-signed URLs (`PUT`, `GET`, `HEAD`). Browsers upload straight to S3, never through Lambda.
  - Unfinished multipart uploads are removed after `incomplete_upload_days`. Old versions are removed after 30 days.
- **KMS key for ID documents** (about USD 1 a month), with rotation on and the alias `alias/<name>-id-documents`.
  - Objects under `id_documents_prefix` must be encrypted with this key. The bucket policy refuses any other `PutObject` there.
  - Only the roles in `id_document_role_arns` can encrypt or decrypt with it, and only through S3. In practice that is the verification function (`professionals`).
  - The account can manage the key but not use it, so a broad IAM policy elsewhere still cannot read ID documents.
  - The list is empty until the function roles exist (HAN-81 PR 3). Until then nobody can use the key, which is safe.

## Inputs

| Name                     | Description                                | Default         |
| ------------------------ | ------------------------------------------ | --------------- |
| `name`                   | Bucket name (globally unique)              | required        |
| `allowed_origins`        | Origins allowed to upload                  | required        |
| `id_documents_prefix`    | Prefix for ID documents                    | `id-documents/` |
| `id_document_role_arns`  | Roles allowed to use the ID-documents key  | `[]`            |
| `incomplete_upload_days` | Days before unfinished uploads are removed | `2`             |

## Outputs

| Name                   | Description                           |
| ---------------------- | ------------------------------------- |
| `bucket_name`          | Bucket name, passed to Lambda         |
| `bucket_arn`           | Bucket ARN, for function permissions  |
| `id_documents_prefix`  | Prefix for ID documents               |
| `id_documents_key_arn` | Key that ID-document uploads must use |
