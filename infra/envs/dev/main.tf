locals {
  environment = "dev"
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

# ---------------------------------------------------------------------------
# Data, files, queues and settings
# ---------------------------------------------------------------------------

module "data" {
  source = "../../modules/data"

  name                = local.name_prefix
  deletion_protection = false
}

module "storage" {
  source = "../../modules/storage"

  name            = "${local.name_prefix}-uploads"
  allowed_origins = [module.app_site.url, module.admin_site.url]
}

module "messaging" {
  source = "../../modules/messaging"

  name_prefix            = local.name_prefix
  payments_function_name = "${local.name_prefix}-payments"
}

module "config" {
  source = "../../modules/config"

  path_prefix = "/handyman/${local.environment}"
}
