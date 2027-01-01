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

  # Only the verification function may encrypt and decrypt ID documents.
  id_document_role_arns = [module.api.role_arns["professionals"]]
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

# ---------------------------------------------------------------------------
# Sign-in and the backend
# ---------------------------------------------------------------------------

module "auth" {
  source = "../../modules/auth"

  name_prefix         = local.name_prefix
  app_url             = module.app_site.url
  admin_url           = module.admin_site.url
  local_dev_urls      = ["http://localhost:4200", "http://localhost:4201"]
  deletion_protection = false

  # Cognito triggers (HAN-14)
  lambda_zip_dir = "${path.root}/../../../backend/dist"
  log_level      = "DEBUG"

  table = {
    name = module.data.table_name
    arn  = module.data.table_arn
  }

  sms_api_key_parameter = {
    name = module.config.parameter_names["sms/api-key"]
    arn  = module.config.parameter_arns["sms/api-key"]
  }

  # SMS goes only to the test numbers in the CONFIG / sms item, at most 20 a day.
  sms_test_numbers_only = true
  sms_limits = {
    per_number_per_hour = 3
    per_number_per_day  = 5
    daily_total         = 20
  }
}

module "api" {
  source = "../../modules/api"

  name_prefix    = local.name_prefix
  lambda_zip_dir = "${path.root}/../../../backend/dist"
  log_level      = "DEBUG"
  cors_origins   = [module.app_site.url, module.admin_site.url]

  users = {
    endpoint  = module.auth.user_pool_endpoint
    client_id = module.auth.app_client_id
    pool_arn  = module.auth.user_pool_arn
  }

  admins = {
    endpoint  = module.auth.admin_pool_endpoint
    client_id = module.auth.admin_client_id
    pool_arn  = module.auth.admin_pool_arn
  }

  table = {
    name = module.data.table_name
    arn  = module.data.table_arn
  }

  uploads = {
    bucket_name          = module.storage.bucket_name
    bucket_arn           = module.storage.bucket_arn
    id_documents_prefix  = module.storage.id_documents_prefix
    id_documents_key_arn = module.storage.id_documents_key_arn
  }

  queues = {
    urls = module.messaging.queue_urls
    arns = module.messaging.queue_arns
  }

  payments_scheduling = {
    group_name = module.messaging.schedule_group_name
    group_arn  = module.messaging.schedule_group_arn
    role_arn   = module.messaging.scheduler_role_arn
  }

  parameters = {
    names = module.config.parameter_names
    arns  = module.config.parameter_arns
  }
}

# ---------------------------------------------------------------------------
# Alarms and the alert email topic. X-Ray is switched on in the api module.
# ---------------------------------------------------------------------------

module "observability" {
  source = "../../modules/observability"

  name_prefix             = local.name_prefix
  environment             = local.environment
  alert_emails            = var.alert_emails
  function_names          = merge(module.api.function_names, module.auth.trigger_function_names)
  sms_limit_metric        = module.auth.sms_limit_metric
  dead_letter_queue_names = module.messaging.dead_letter_queue_names
  http_api_id             = module.api.http_api_id
}
