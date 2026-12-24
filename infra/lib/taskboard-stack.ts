import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecr from 'aws-cdk-lib/aws-ecr';

export interface TaskboardStackProps extends cdk.StackProps {
  projectName?: string;
}

export class TaskboardStack extends cdk.Stack {
  public readonly vpc: ec2.Vpc;
  public readonly ecrRepo: ecr.Repository;
  public readonly corsOrigin: string;

  constructor(scope: Construct, id: string, props: TaskboardStackProps = {}) {
    super(scope, id, props);
    const projectName = this.node.tryGetContext('projectName') ?? props.projectName ?? 'taskboard';
    this.corsOrigin = this.node.tryGetContext('corsOrigin') ?? 'https://your-frontend.vercel.app';

    // VPC: 10.0.0.0/16, 2 public subnets across 2 AZs, no NAT gateway
    this.vpc = new ec2.Vpc(this, 'Vpc', {
      ipAddresses: ec2.IpAddresses.cidr('10.0.0.0/16'),
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        {
          name: 'public',
          cidrMask: 24,
          subnetType: ec2.SubnetType.PUBLIC,
        },
      ],
      });
      cdk.Tags.of(this.vpc).add('Name', `${projectName}-vpc`, { excludeResourceTypes: [] });

    // ECR repository for the backend image, scan-on-push
    this.ecrRepo = new ecr.Repository(this, 'BackendEcr', {
      repositoryName: `${projectName}-backend`,
      imageScanOnPush: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      });
      cdk.Tags.of(this.ecrRepo).add('Name', `${projectName}-backend-ecr`, { excludeResourceTypes: [] });
  }
}
