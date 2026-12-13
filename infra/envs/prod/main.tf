locals {
  environment = "prod"
  name_prefix = "handyman-${local.environment}"

  tags = {
    Project     = "handyman"
    Environment = local.environment
    ManagedBy   = "terraform"
  }
}

# ---------------------------------------------------------------------------
# Web apps: the mobile-first app for clients and professionals, and the admin
# console. No custom domain yet; both are served on *.cloudfront.net.
# ---------------------------------------------------------------------------

module "app_site" {
  source = "../../modules/frontend_site"

  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  name = "${local.name_prefix}-app"
}

module "admin_site" {
  source = "../../modules/frontend_site"

  providers = {
    aws           = aws
    aws.us_east_1 = aws.us_east_1
  }

  name = "${local.name_prefix}-admin"
}
