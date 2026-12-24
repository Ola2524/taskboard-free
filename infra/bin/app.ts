import * as cdk from 'aws-cdk-lib';
import { TaskboardStack } from '../lib/taskboard-stack';

const app = new cdk.App();
new TaskboardStack(app, 'TaskboardStack', {
  projectName: 'taskboard',
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION,
  },
  description: 'Taskboard backend on AWS ECS Fargate (migrated from Terraform)',
});
