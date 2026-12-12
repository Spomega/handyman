locals {
  environment = "prod"
  name_prefix = "handyman-${local.environment}"

  tags = {
    Project     = "handyman"
    Environment = local.environment
    ManagedBy   = "terraform"
  }
}

data "aws_region" "current" {}

data "aws_region" "us_east_1" {
  provider = aws.us_east_1
}

# Module calls for the Handyman stack are added here in HAN-81.
