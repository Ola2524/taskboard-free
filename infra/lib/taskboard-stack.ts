import { Stack, StackProps } from 'aws-cdk-lib';
import { Construct } from 'constructs';

export interface TaskboardStackProps extends StackProps {
  awsRegion?: string;
  project?: string;
  environment?: string;
  vpcCidr?: string;
  publicSubnetCidrs?: string[];
  containerPort?: number;
  taskCpu?: number;
  taskMemory?: number;
  taskCount?: number;
  imageTag?: string;
  ecrImageUri?: string;
  databaseUrl?: string;
  corsOrigin?: string;
  albTargetGroupHealthCheckPath?: string;
  albTargetGroupHealthCheckPort?: string;
}

export class TaskboardStack extends Stack {
  private readonly awsRegion: string;
  private readonly project: string;
  private readonly environmentName: string;
  private readonly vpcCidr: string;
  private readonly publicSubnetCidrs: string[];
  private readonly containerPort: number;
  private readonly taskCpu: number;
  private readonly taskMemory: number;
  private readonly taskCount: number;
  private readonly imageTag: string;
  private readonly ecrImageUri?: string;
  private readonly databaseUrl?: string;
  private readonly corsOrigin?: string;
  private readonly albTargetGroupHealthCheckPath: string;
  private readonly albTargetGroupHealthCheckPort: string;

  constructor(
    scope: Construct,
    id: string,
    props: TaskboardStackProps = {},
  ) {
    super(scope, id, props);

    this.awsRegion = props.awsRegion ?? 'us-east-1';
    this.project = props.project ?? 'taskboard';
    this.environmentName = props.environment ?? 'prod';
    this.vpcCidr = props.vpcCidr ?? '10.0.0.0/16';
    this.publicSubnetCidrs = props.publicSubnetCidrs ?? [
      '10.0.1.0/24',
      '10.0.2.0/24',
    ];
    this.containerPort = props.containerPort ?? 4000;
    this.taskCpu = props.taskCpu ?? 256;
    this.taskMemory = props.taskMemory ?? 512;
    this.taskCount = props.taskCount ?? 1;
    this.imageTag = props.imageTag ?? 'latest';
    this.ecrImageUri = props.ecrImageUri;
    this.databaseUrl = props.databaseUrl;
    this.corsOrigin = props.corsOrigin;
    this.albTargetGroupHealthCheckPath =
      props.albTargetGroupHealthCheckPath ?? '/health';
    this.albTargetGroupHealthCheckPort =
      props.albTargetGroupHealthCheckPort ?? '4000';
  }
}
