terraform {
  backend "s3" {
    bucket       = "handyman-tfstate-euw1"
    key          = "envs/prod/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}
