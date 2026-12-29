import { Stack, StackProps } from 'aws-cdk-lib';
import { Construct } from 'constructs';

export class TaskboardStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // TODO: VPC — networking foundation (public/private subnets, NAT gateways)
    // TODO: ECR — container image repositories for backend and frontend
    // TODO: ECS — Fargate cluster, task definitions, and services
    // TODO: ALB — application load balancer, target groups, and listeners
    // TODO: Secrets Manager — database credentials and application secrets
  }
}
