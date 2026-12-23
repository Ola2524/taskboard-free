#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { TaskboardStack } from '../lib/taskboard-stack';

const app = new cdk.App();
new TaskboardStack(app, 'TaskboardStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
  },
  description: 'Taskboard backend on ECS Fargate with ALB, ECR, and Secrets Manager',
});
