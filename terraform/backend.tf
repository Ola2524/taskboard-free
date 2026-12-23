# Terraform remote state backend.
#
# NOTE: The S3 bucket "taskboard-terraform-state" must exist BEFORE the first
# `terraform init` (create it manually or with the AWS CLI). For validation
# without a state bucket, run `terraform init -backend=false`.
terraform {
  backend "s3" {
    bucket = "taskboard-terraform-state"
    key    = "taskboard/terraform.tfstate"
    region = "us-east-1"
  }
}
