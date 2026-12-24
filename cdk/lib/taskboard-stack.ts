import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';

export interface TaskboardStackProps extends cdk.StackProps {
  description: string;
}

export class TaskboardStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props: TaskboardStackProps) {
    super(scope, id, props);

    // VPC: 2 AZs, public + private subnets
    const vpc = new ec2.Vpc(this, 'Vpc', {
      maxAzs: 2,
      natGateways: 1,
      subnetConfiguration: [
        { name: 'public', subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
        { name: 'private', subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS, cidrMask: 24 },
      ],
    });

    // ECR repository
    const repository = new ecr.Repository(this, 'BackendRepository', {
      repositoryName: 'taskboard-backend',
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // CloudWatch log group
    const logGroup = new logs.LogGroup(this, 'BackendLogGroup', {
      logGroupName: '/ecs/taskboard/backend',
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // ECS cluster
    const cluster = new ecs.Cluster(this, 'Cluster', {
      clusterName: 'taskboard-cluster',
      vpc,
    });

    // Task definition
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'TaskDefinition', {
      family: 'taskboard-backend',
      cpu: 256,
      memoryLimitMiB: 512,
    });

    const container = taskDefinition.addContainer('BackendContainer', {
      containerName: 'backend',
      image: ecs.ContainerImage.fromEcrRepository(repository, 'latest'),
      logging: ecs.LogDrivers.awsLogs({
        logGroup,
        streamPrefix: 'ecs',
      }),
      portMappings: [{ containerPort: 4000 }],
    });

    container.addSecret('DATABASE_URL', ecs.Secret.fromSecretsManager(
      secretsmanager.Secret.fromSecretNameV2(this, 'DatabaseUrlSecret', 'database_url'),
    ));

    // ALB
    const alb = new elbv2.ApplicationLoadBalancer(this, 'Alb', {
      loadBalancerName: 'taskboard-alb',
      vpc,
      internetFacing: true,
    });

    const targetGroup = new elbv2.ApplicationTargetGroup(this, 'BackendTargetGroup', {
      targetGroupName: 'taskboard-backend-tg',
      vpc,
      port: 4000,
      protocol: elbv2.ApplicationProtocol.HTTP,
      targetType: elbv2.TargetType.IP,
      healthCheck: {
        path: '/health',
        interval: cdk.Duration.seconds(30),
        timeout: cdk.Duration.seconds(5),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
      },
    });

    alb.addListener('HttpListener', {
      port: 80,
      defaultAction: elbv2.ListenerAction.forward([targetGroup]),
    });

    // ECS service
    const service = new ecs.FargateService(this, 'BackendService', {
      serviceName: 'taskboard-backend',
      cluster,
      taskDefinition,
      desiredCount: 1,
      assignPublicIp: false,
    });

    service.attachToApplicationTargetGroup(targetGroup);

    // Outputs
    new cdk.CfnOutput(this, 'AlbDnsName', {
      value: alb.loadBalancerDnsName,
      exportName: 'TaskboardAlbDnsName',
    });
    new cdk.CfnOutput(this, 'EcrRepositoryUrl', {
      value: repository.repositoryUri,
      exportName: 'TaskboardEcrRepositoryUrl',
    });
  }
}
