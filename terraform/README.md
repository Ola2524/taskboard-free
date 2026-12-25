# Terraform — AWS Backend Deployment

## File Layout

```
terraform/
├── versions.tf              # Terraform + provider version constraints
├── providers.tf             # AWS provider config (region, default tags)
├── variables.tf             # Input variables
├── terraform.tfvars.example # Example variable values (copy to terraform.tfvars)
├── .gitignore               # Ignores state, .terraform/, terraform.tfvars
├── aws/
│   ├── main.tf              # VPC module wiring
│   ├── ecr.tf               # ECR repository
│   ├── secrets.tf           # Secrets Manager secret (Neon DATABASE_URL)
│   ├── iam.tf               # IAM roles: ECS task, ECS service, ALB
│   ├── security_groups.tf   # Security groups: ALB (port 80), ECS (port 4000)
│   ├── alb.tf               # ALB, target group, HTTP listener
│   ├── ecs.tf               # ECS cluster, task definition, Fargate service
│   └── outputs.tf           # Outputs: ECR URL, secret ARN, VPC, subnets
└── modules/
    └── vpc/
        ├── main.tf          # VPC, IGW, public subnets, route table (no NAT)
        ├── variables.tf     # Module inputs
        └── outputs.tf       # Module outputs
```

## Architecture

- **VPC**: 2 public subnets, 1 internet gateway, no NAT gateway.
- **ECR**: 1 repository (`taskboard-backend`), scan-on-push enabled.
- **Secrets Manager**: 1 secret (`taskboard-prod-database-url`) holding the Neon `DATABASE_URL`.
- **IAM**: 3 roles — ECS task (read secret), ECS service (pull ECR, write CloudWatch Logs), ALB (register/deregister targets).
- **ALB**: 1 Application Load Balancer, HTTP listener on port 80, target group on port 4000 with `/health` health check.
- **ECS Fargate**: 1 cluster, 1 task definition (256 CPU / 512 MB), 1 service (1 task), `awsvpc` network mode, public IP assignment.

## Quick Start

```bash
cp terraform.tfvars.example terraform.tfvars
# Edit terraform.tfvars: set neon_database_url and cors_origin
terraform init
terraform plan
terraform apply
```

## Destroy

```bash
cd terraform
terraform destroy
```
