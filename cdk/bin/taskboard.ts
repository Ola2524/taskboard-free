import * as cdk from 'aws-cdk-lib';
import { TaskboardStack } from '../lib/taskboard-stack';

const app = new cdk.App();
new TaskboardStack(app, 'TaskboardStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT ?? '123456789012',
    region: process.env.CDK_DEFAULT_REGION ?? 'us-east-1',
  },
  description: 'Taskboard backend infrastructure on AWS ECS Fargate',
});
