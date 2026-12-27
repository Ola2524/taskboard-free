# AWS CDK — Taskboard Infrastructure

This directory contains the AWS CDK configuration for deploying the taskboard backend to AWS using ECS Fargate.

## Architecture

- **VPC**: 10.0.0.0/16 with 2 public subnets
- **ECR**: Repository for the backend container image with scan-on-push and 30-day retention
- **ECS Fargate**: 1 task (256 CPU / 512 MB) running the backend container on port 4000
- **ALB**: Application Load Balancer on port 80 forwarding to the backend target group
- **IAM**: Task execution role (ECR pull, CloudWatch Logs, Secrets Manager) and task role (Secrets Manager)
- **Database**: External (Neon) — DATABASE_URL is read from AWS Secrets Manager at container startup

## Prerequisites

- AWS CLI configured with appropriate credentials
- AWS CDK v2 installed (`npm install -g aws-cdk`)
- AWS Secrets Manager secrets created for DATABASE_URL and CORS_ORIGIN

## Usage

```bash
cd infra
npm install
npx cdk synth    # to synthesize the CloudFormation template
npx cdk deploy   # to deploy the infrastructure
npx cdk destroy  # to destroy the infrastructure
```

## Outputs

| Output | Description |
| --- | --- |
| AlbDnsName | DNS name of the Application Load Balancer |
| EcrRepositoryUrl | URL of the ECR repository |
| EcsServiceName | Name of the ECS service |
| VpcId | ID of the VPC |
