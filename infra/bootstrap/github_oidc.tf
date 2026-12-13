# ---------------------------------------------------------------------------
# GitHub Actions roles (HAN-82). The workflows sign in with OpenID Connect,
# so no AWS keys are stored in GitHub.
#
# The account already has the GitHub OIDC provider (created for other
# projects). An account can have only one provider per URL, so it is read
# here, not created.
#
# This repository uses GitHub's immutable subject claims, so tokens carry
# "repo:<owner>@<owner id>/<repo>@<repo id>:<context>", not "repo:owner/repo".
# ---------------------------------------------------------------------------

data "aws_iam_openid_connect_provider" "github" {
  url = "https://token.actions.githubusercontent.com"
}

locals {
  github_environments = toset(["dev", "prod"])
}

data "aws_iam_policy_document" "github_trust" {
  for_each = merge(
    # Plans may run from any branch; they only read, plus the lock and the saved plan.
    { plan = "${var.github_subject_prefix}:ref:refs/heads/*" },
    # Applies run only inside a GitHub environment. The environments allow
    # only main and need a reviewer's approval.
    { for env in local.github_environments : "deploy-${env}" => "${var.github_subject_prefix}:environment:${env}" },
  )

  statement {
    actions = ["sts:AssumeRoleWithWebIdentity"]

    principals {
      type        = "Federated"
      identifiers = [data.aws_iam_openid_connect_provider.github.arn]
    }

    condition {
      test     = "StringEquals"
      variable = "token.actions.githubusercontent.com:aud"
      values   = ["sts.amazonaws.com"]
    }

    condition {
      test     = "StringLike"
      variable = "token.actions.githubusercontent.com:sub"
      values   = [each.value]
    }
  }
}

# --- Plan role -------------------------------------------------------------

resource "aws_iam_role" "github_plan" {
  name                 = "handyman-github-plan"
  description          = "GitHub Actions: terraform plan for dev and prod (read-only)."
  assume_role_policy   = data.aws_iam_policy_document.github_trust["plan"].json
  max_session_duration = 3600
}

resource "aws_iam_role_policy_attachment" "github_plan_read_only" {
  role       = aws_iam_role.github_plan.name
  policy_arn = "arn:aws:iam::aws:policy/ReadOnlyAccess"
}

data "aws_iam_policy_document" "github_plan" {
  statement {
    sid     = "StateLockAndSavedPlans"
    actions = ["s3:PutObject", "s3:DeleteObject"]
    resources = [
      "${aws_s3_bucket.state.arn}/envs/*/terraform.tfstate.tflock",
      "${aws_s3_bucket.state.arn}/plans/*",
    ]
  }

  # Refreshing the SSM SecureString parameters reads them with decryption.
  # The plan role can therefore read provider keys; only this repository's
  # branches can use it, and only the owner can push branches.
  statement {
    sid       = "ReadSecureStringParameters"
    actions   = ["kms:Decrypt"]
    resources = ["*"]

    condition {
      test     = "StringEquals"
      variable = "kms:ViaService"
      values   = ["ssm.${var.region}.amazonaws.com"]
    }

    condition {
      test     = "StringLike"
      variable = "kms:EncryptionContext:PARAMETER_ARN"
      values   = ["arn:aws:ssm:${var.region}:${var.aws_account_id}:parameter/handyman/*"]
    }
  }
}

resource "aws_iam_role_policy" "github_plan" {
  name   = "state-and-parameters"
  role   = aws_iam_role.github_plan.id
  policy = data.aws_iam_policy_document.github_plan.json
}

# --- Deploy roles, one per environment -------------------------------------
# Terraform creates IAM roles, Lambda functions and everything else, so these
# have AdministratorAccess. What limits them is the trust: only a job in that
# GitHub environment, which runs from main after approval.

resource "aws_iam_role" "github_deploy" {
  for_each = local.github_environments

  name                 = "handyman-github-deploy-${each.key}"
  description          = "GitHub Actions: terraform apply and frontend deploy for ${each.key}."
  assume_role_policy   = data.aws_iam_policy_document.github_trust["deploy-${each.key}"].json
  max_session_duration = 3600
}

resource "aws_iam_role_policy_attachment" "github_deploy_admin" {
  for_each = local.github_environments

  role       = aws_iam_role.github_deploy[each.key].name
  policy_arn = "arn:aws:iam::aws:policy/AdministratorAccess"
}
