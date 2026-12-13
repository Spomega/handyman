# Secret parameters for outside providers. Terraform creates each one with a
# placeholder through a write-only argument (value_wo), so no value, real or
# placeholder, is ever stored in Terraform state. The real values are set
# outside Terraform with `aws ssm put-parameter --overwrite`, and Terraform
# never reads them back.
#
# SecureString with the AWS managed key alias/aws/ssm: encrypted, and free.

resource "aws_ssm_parameter" "secret" {
  for_each = var.secrets

  name        = "${var.path_prefix}/${each.key}"
  description = "${each.value}. Set outside Terraform."
  type        = "SecureString"
  tier        = "Standard"

  value_wo         = "set-me-outside-terraform"
  value_wo_version = 1
}
