# Terraform S3 remote state backend.
#
# NOTE: This backend block is intentionally commented out. The S3 bucket and
# DynamoDB lock table must exist before "terraform init" can use the remote
# backend. Run "terraform apply" once with the block commented out to create
# the bucket and table (see state.tf), then uncomment this block and run
# "terraform init" again to migrate state to S3.
#
# terraform {
#   backend "s3" {
#     bucket         = var.tf_state_bucket
#     key            = "taskboard/${var.environment}.tfstate"
#     region         = var.aws_region
#     dynamodb_table = var.tf_state_lock_table
#     encrypt        = true
#   }
# }
