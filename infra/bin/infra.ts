#!/usr/bin/env node
import * as cdk from 'aws-cdk-lib/core';
import { TaskboardStack } from '../lib/taskboard-stack';

const app = new cdk.App();
new TaskboardStack(app, 'TaskboardStack', {});
