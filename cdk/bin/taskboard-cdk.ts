#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib';
import { TaskboardStack } from '../lib/taskboard-stack';

const app = new cdk.App();
new TaskboardStack(app, 'TaskboardStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
  description: 'Taskboard backend infrastructure on AWS ECS Fargate',
});
