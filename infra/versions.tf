terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }

  # NOTE: The S3 bucket and DynamoDB table must be created before the first
  # terraform init. Create them manually or via a bootstrap script:
  #   aws s3 mb s3://taskboard-terraform-state
  #   aws dynamodb create-table \
  #     --table-name taskboard-terraform-locks \
  #     --attribute-definitions AttributeName=LockID,AttributeType=S \
  #     --key-schema AttributeName=LockID,KeyType=HASH \
  #     --billing-mode PAY_PER_REQUEST
  backend "s3" {
    bucket         = "taskboard-terraform-state"
    key            = "taskboard/terraform.tfstate"
    region         = "us-east-1"
    dynamodb_table = "taskboard-terraform-locks"
    encrypt        = true
  }
}

provider "aws" {
  region = var.aws_region
  default_tags {
    tags = {
      project    = "taskboard"
      managed_by = "terraform"
    }
  }
}
