# Terraform — Backend Deployment on AWS

This root module deploys the taskboard backend to AWS ECS Fargate behind a public ALB.

## Prerequisites

- AWS CLI configured with credentials (`aws configure` or environment variables)
- Terraform >= 1.5
- A Neon Postgres `DATABASE_URL` (connection string for the backend)

## Initialize

The S3 state bucket (`taskboard-terraform-state`) must exist before the first init:

```sh
terraform init
```

For local validation without a state bucket:

```sh
terraform init -backend=false
```

## Apply

```sh
terraform apply \
  -var "database_url=postgresql://user:password@host/db?sslmode=require" \
  -var "aws_region=us-east-1"
```

## Destroy

```sh
terraform destroy
```

## Outputs

- `alb_dns_name` — DNS name of the public ALB
- `ecr_repository_url` — URL of the backend ECR repository
- `ecs_cluster_name` — Name of the ECS cluster
- `database_secret_arn` — ARN of the DATABASE_URL Secrets Manager secret

## Container image

The backend image is built and pushed to GHCR by the existing
`.github/workflows/push-ghcr.yml` workflow. The `container_image` variable
defaults to `latest`; for reproducible deploys, set it to a specific
`sha-<sha>` tag produced by that workflow.
