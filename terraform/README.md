# Terraform — AWS ECS Fargate Backend Deployment

This directory contains the Terraform configuration for deploying the taskboard backend to AWS using ECS Fargate.

## Architecture

- **VPC**: 10.0.0.0/16 with 2 public subnets (no NAT gateway, no private subnets)
- **ECR**: Repository for the backend container image with scan-on-push and 10-image retention
- **ECS Fargate**: 1 task (256 CPU / 512 MB) running the backend container on port 4000
- **ALB**: Application Load Balancer on port 80 forwarding to the backend target group
- **IAM**: Task execution role (ECR pull, CloudWatch Logs, Secrets Manager) and task role (Secrets Manager)
- **Database**: External (Neon) — `DATABASE_URL` is read from AWS Secrets Manager at container startup

## Prerequisites

Before running `terraform apply`, you must:

1. **Create AWS Secrets Manager secrets** (or use existing ones):
   - A secret containing `DATABASE_URL` (the Neon PostgreSQL connection string)
   - A secret containing `CORS_ORIGIN` (the frontend URL, e.g. `https://taskboard.vercel.app`)

2. **Push the backend image to ECR**:
   The `push-ghcr.yml` workflow pushes to GHCR. For ECR, you will need to either:
   - Update the workflow to also push to ECR, or
   - Manually push: `docker build -t <account-id>.dkr.ecr.<region>.amazonaws.com/taskboard-backend:latest ./backend && docker push <account-id>.dkr.ecr.<region>.amazonaws.com/taskboard-backend:latest`

3. **Set the `container_image` variable** to the ECR image URI (or keep the GHCR default if pulling from GHCR).

## Usage

```bash
cd terraform

# Initialize (first time only, or after provider changes)
terraform init

# Validate
terraform validate

# Plan
terraform plan -var 'aws_region=us-east-1' \
  -var 'secrets_manager_database_url=arn:aws:secretsmanager:us-east-1:123456789012:secret:taskboard-database-url-xxxx' \
  -var 'secrets_manager_cors_origin=arn:aws:secretsmanager:us-east-1:123456789012:secret:taskboard-cors-origin-xxxx'

# Apply
terraform apply
```

## CI/CD

The `.github/workflows/terraform-validate.yml` workflow runs `terraform fmt -check` and `terraform validate` on every push to `main` and on every pull request that touches files under `terraform/`. It does NOT run `terraform plan` or `terraform apply`.

## Outputs

| Output | Description |
|--------|-------------|
| `alb_dns_name` | DNS name of the Application Load Balancer |
| `ecr_repository_url` | URL of the ECR repository |
| `ecs_service_name` | Name of the ECS service |
| `vpc_id` | ID of the VPC |
