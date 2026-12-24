import { App } from 'aws-cdk-lib';
import { TaskboardStack } from '../lib/taskboard-stack';

const app = new App();

new TaskboardStack(app, 'TaskboardStack');

export default app;
