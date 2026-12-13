# Two user pools, because Cognito sets MFA per pool, not per group:
# - users: clients and professionals, who sign up themselves
# - admins: staff, created by an administrator, with an authenticator app
#   (TOTP) required as the second step (NFR-010)
#
# Social sign-in, Lambda triggers and SMS codes are added in HAN-1.

locals {
  pool_deletion_protection = var.deletion_protection ? "ACTIVE" : "INACTIVE"
  user_callback_origins    = concat([var.app_url], var.local_dev_urls)
  admin_callback_origins   = concat([var.admin_url], var.local_dev_urls)
}

# ---------------------------------------------------------------------------
# Clients and professionals
# ---------------------------------------------------------------------------

resource "aws_cognito_user_pool" "users" {
  name                = "${var.name_prefix}-users"
  deletion_protection = local.pool_deletion_protection

  # Sign in with email or phone number. This cannot change after creation;
  # changing it means a new pool (open question Q-14 in the specification).
  username_attributes      = ["email", "phone_number"]
  auto_verified_attributes = ["email"]

  username_configuration {
    case_sensitive = false
  }

  mfa_configuration = "OPTIONAL"

  software_token_mfa_configuration {
    enabled = true
  }

  password_policy {
    minimum_length                   = 8
    require_lowercase                = true
    require_uppercase                = false
    require_numbers                  = true
    require_symbols                  = false
    temporary_password_validity_days = 7
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "verified_email"
      priority = 1
    }
  }

  # Cognito's own email sender: free, about 50 emails a day. Fine for
  # development; production moves to SES before launch.
  email_configuration {
    email_sending_account = "COGNITO_DEFAULT"
  }
}

resource "aws_cognito_user_group" "users" {
  for_each = {
    client       = "Clients who request jobs"
    professional = "Tradespeople who quote for and do jobs"
  }

  name         = each.key
  description  = each.value
  user_pool_id = aws_cognito_user_pool.users.id
}

resource "aws_cognito_user_pool_domain" "users" {
  domain       = var.name_prefix
  user_pool_id = aws_cognito_user_pool.users.id
}

resource "aws_cognito_user_pool_client" "app" {
  name         = "${var.name_prefix}-app"
  user_pool_id = aws_cognito_user_pool.users.id

  # A browser app cannot keep a secret: authorization code flow with PKCE.
  generate_secret                      = false
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_flows                  = ["code"]
  allowed_oauth_scopes                 = ["openid", "email", "phone", "profile"]
  supported_identity_providers         = ["COGNITO"]
  callback_urls                        = [for origin in local.user_callback_origins : "${origin}/auth/callback"]
  logout_urls                          = local.user_callback_origins

  explicit_auth_flows           = ["ALLOW_USER_SRP_AUTH", "ALLOW_REFRESH_TOKEN_AUTH"]
  prevent_user_existence_errors = "ENABLED"
  enable_token_revocation       = true

  access_token_validity  = 60
  id_token_validity      = 60
  refresh_token_validity = 30

  token_validity_units {
    access_token  = "minutes"
    id_token      = "minutes"
    refresh_token = "days"
  }
}

# ---------------------------------------------------------------------------
# Staff
# ---------------------------------------------------------------------------

resource "aws_cognito_user_pool" "admins" {
  name                = "${var.name_prefix}-admins"
  deletion_protection = local.pool_deletion_protection

  username_attributes      = ["email"]
  auto_verified_attributes = ["email"]

  username_configuration {
    case_sensitive = false
  }

  # Staff accounts are created by an administrator, never by sign-up.
  admin_create_user_config {
    allow_admin_create_user_only = true
  }

  # Second step required: an authenticator app.
  mfa_configuration = "ON"

  software_token_mfa_configuration {
    enabled = true
  }

  password_policy {
    minimum_length                   = 12
    require_lowercase                = true
    require_uppercase                = true
    require_numbers                  = true
    require_symbols                  = true
    temporary_password_validity_days = 3
  }

  account_recovery_setting {
    recovery_mechanism {
      name     = "admin_only"
      priority = 1
    }
  }

  email_configuration {
    email_sending_account = "COGNITO_DEFAULT"
  }
}

resource "aws_cognito_user_group" "admin" {
  name         = "admin"
  description  = "Staff with access to the admin console"
  user_pool_id = aws_cognito_user_pool.admins.id
}

resource "aws_cognito_user_pool_domain" "admins" {
  domain       = "${var.name_prefix}-admin"
  user_pool_id = aws_cognito_user_pool.admins.id
}

resource "aws_cognito_user_pool_client" "admin" {
  name         = "${var.name_prefix}-admin"
  user_pool_id = aws_cognito_user_pool.admins.id

  generate_secret                      = false
  allowed_oauth_flows_user_pool_client = true
  allowed_oauth_flows                  = ["code"]
  allowed_oauth_scopes                 = ["openid", "email", "profile"]
  supported_identity_providers         = ["COGNITO"]
  callback_urls                        = [for origin in local.admin_callback_origins : "${origin}/auth/callback"]
  logout_urls                          = local.admin_callback_origins

  explicit_auth_flows           = ["ALLOW_USER_SRP_AUTH", "ALLOW_REFRESH_TOKEN_AUTH"]
  prevent_user_existence_errors = "ENABLED"
  enable_token_revocation       = true

  # Shorter sessions for staff.
  access_token_validity  = 30
  id_token_validity      = 30
  refresh_token_validity = 12

  token_validity_units {
    access_token  = "minutes"
    id_token      = "minutes"
    refresh_token = "hours"
  }
}
