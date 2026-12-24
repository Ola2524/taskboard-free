# Taskboard AWS CDK Infrastructure

This directory contains the AWS CDK (TypeScript) infrastructure for deploying the Taskboard backend to AWS ECS Fargate.

## Prerequisites
- AWS credentials with permissions for EC2, ECS, ECR, ELB, IAM, and Secrets Manager
- An existing AWS Secrets Manager secret containing the Neon `DATABASE_URL` (default name: `taskboard/database-url`)
- The backend Docker image pushed to ECR (or GHCR if using the default)

## Usage
```bash
cd cdk
npm install
npx cdk bootstrap
npx cdk synth
npx cdk deploy
```

## Key Resources
- **VPC**: 2 public subnets, no NAT gateway
- **ECR**: `taskboard-backend` repository
- **ECS Fargate**: 1 task (256 CPU / 512 MB), `awsvpc` network mode
- **ALB**: Internet-facing, HTTP:80 → container:4000, health check on `/health`
- **IAM**: Task execution role (ECR pull + Secrets Manager), task role, service role
- **Secrets Manager**: `DATABASE_URL` injected via ECS `secrets` (no plaintext in task definition)

## CI/CD
The `cdk-validate` job in `.github/workflows/ci.yml` runs `cdk synth` on every PR and push to main. No deploy is run in CI.
