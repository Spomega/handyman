# Bootstrap keeps its own state in the bucket it creates, under its own key.
# The very first run happens before the bucket exists: see infra/README.md.
terraform {
  backend "s3" {
    bucket       = "handyman-tfstate-euw1"
    key          = "bootstrap/terraform.tfstate"
    region       = "eu-west-1"
    encrypt      = true
    use_lockfile = true
  }
}
