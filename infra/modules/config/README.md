# config

Secret settings for outside providers, in Systems Manager Parameter Store: Paystack, the SMS provider and Google Maps.

## What it creates

One `SecureString` parameter per entry in `secrets`, at `<path_prefix>/<path>`, encrypted with the AWS managed key `alias/aws/ssm`. Standard parameters and the managed key are free.

## Values never touch Terraform

- Each parameter is created with a placeholder through the write-only argument `value_wo`. Terraform sends it once and stores no value in state, not even the placeholder.
- Set the real values by hand:

  ```sh
  aws ssm put-parameter --overwrite --type SecureString \
    --name /handyman/dev/paystack/secret-key --value '<secret>'
  ```

- Terraform never reads values back, so changing one by hand causes no drift.
- Functions read parameters at runtime, with `ssm:GetParameter` on their own parameters only (HAN-81 PR 3).

## Inputs

| Name          | Description                              | Default                            |
| ------------- | ---------------------------------------- | ---------------------------------- |
| `path_prefix` | Path prefix, for example `/handyman/dev` | required                           |
| `secrets`     | Short path => description                | Paystack, SMS and Google Maps keys |

## Outputs

| Name              | Description                          |
| ----------------- | ------------------------------------ |
| `parameter_names` | Full names by short path             |
| `parameter_arns`  | ARNs by short path, for IAM policies |
