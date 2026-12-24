# Taskboard AWS CDK Infrastructure

This directory contains the AWS CDK infrastructure for deploying the taskboard backend to AWS ECS Fargate.

## Prerequisites

- Node.js >= 18
- AWS CLI configured with credentials
- An existing Neon Postgres connection string

## Setup

1. `cd infra`
2. `npm install`
3. `npx cdk synth`
4. `npx cdk deploy`

Note: The GitHub Actions workflow `cdk-synth.yml` runs `npx cdk synth` on every PR that touches `infra/`. It does NOT run `npx cdk deploy`.
