import { App } from 'aws-cdk-lib';
import { TaskboardStack } from './stack';

const app = new App();

new TaskboardStack(app, 'TaskboardStack', {
  env: {
    account: process.env.CDK_DEFAULT_ACCOUNT,
    region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
  },
});
