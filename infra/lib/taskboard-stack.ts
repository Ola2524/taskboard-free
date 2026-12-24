import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as targets from 'aws-cdk-lib/aws-elasticloadbalancingv2-targets';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';

export interface TaskboardStackProps extends cdk.StackProps {
  projectName?: string;
}

export class TaskboardStack extends cdk.Stack {
  public readonly vpc: ec2.Vpc;
  public readonly ecrRepo: ecr.Repository;
  public readonly corsOrigin: string;
  public readonly alb: elbv2.ApplicationLoadBalancer;
  public readonly httpListener: elbv2.ApplicationListener;
  public readonly backendTg: elbv2.ApplicationTargetGroup;
  public readonly ecsSg: ec2.SecurityGroup;
  public readonly cluster: ecs.Cluster;
  public readonly service: ecs.FargateService;
  public readonly taskDef: ecs.FargateTaskDefinition;
  public readonly backendLogGroup: logs.LogGroup;
  public readonly databaseUrlSecret: secretsmanager.Secret;
  public readonly ecsTaskExecutionRole: iam.Role;
  public readonly ecsTaskRole: iam.Role;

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

    // ALB security group: public inbound HTTP/HTTPS
    const albSg = new ec2.SecurityGroup(this, 'AlbSg', {
      vpc: this.vpc,
      allowAllOutbound: true,
      description: 'Allow inbound HTTP/HTTPS to the ALB',
    });
    albSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80), 'HTTP');
    albSg.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), 'HTTPS');
    cdk.Tags.of(albSg).add('Name', `${projectName}-alb-sg`, { excludeResourceTypes: [] });

    // ECS security group: tasks reachable from the ALB
    this.ecsSg = new ec2.SecurityGroup(this, 'EcsSg', {
      vpc: this.vpc,
      allowAllOutbound: true,
      description: 'Allow inbound from ALB to ECS tasks',
    });
    cdk.Tags.of(this.ecsSg).add('Name', `${projectName}-ecs-sg`, { excludeResourceTypes: [] });

    // Internet-facing ALB mirroring terraform/alb.tf
    this.alb = new elbv2.ApplicationLoadBalancer(this, 'Alb', {
      vpc: this.vpc,
      internetFacing: true,
      securityGroup: albSg,
    });

    this.backendTg = new elbv2.ApplicationTargetGroup(this, 'BackendTg', {
      port: 4000,
      protocol: elbv2.ApplicationProtocol.HTTP,
      vpc: this.vpc,
      targetType: elbv2.TargetType.IP,
      healthCheck: {
        path: '/health',
        port: 'traffic-port',
        healthyHttpCodes: '200-299',
        interval: cdk.Duration.seconds(10),
        timeout: cdk.Duration.seconds(5),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
      },
    });
    cdk.Tags.of(this.backendTg).add('Name', `${projectName}-backend-tg`, { excludeResourceTypes: [] });

    this.httpListener = this.alb.addListener('HttpListener', {
      port: 80,
      protocol: elbv2.ApplicationProtocol.HTTP,
      open: false,
      defaultAction: elbv2.ListenerAction.forward([this.backendTg]),
    });
    cdk.Tags.of(this.alb).add('Name', `${projectName}-alb`, { excludeResourceTypes: [] });

    // CloudWatch log group mirroring terraform/ecs.tf (30-day retention)
    this.backendLogGroup = new logs.LogGroup(this, 'BackendLogGroup', {
      logGroupName: `/ecs/${projectName}/backend`,
      retention: logs.RetentionDays.ONE_MONTH, // 30 days
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });
    cdk.Tags.of(this.backendLogGroup).add('Name', `${projectName}-backend-logs`);

    // ECS cluster mirroring terraform/ecs.tf
    this.cluster = new ecs.Cluster(this, 'Cluster', {
      clusterName: `${projectName}-cluster`,
      containerInsights: true,
      vpc: this.vpc,
    });
    cdk.Tags.of(this.cluster).add('Name', `${projectName}-cluster`);

    // Secrets Manager secret for the Neon PostgreSQL connection string
    // (secret VALUE is set outside CDK via `aws secretsmanager put-secret-value`)
    this.databaseUrlSecret = new secretsmanager.Secret(this, 'DatabaseUrlSecret', {
      secretName: `${projectName}/database-url`,
      description: 'Neon PostgreSQL connection string for taskboard backend',
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });
    cdk.Tags.of(this.databaseUrlSecret).add('Name', `${projectName}-database-url`);

    // Task execution role: pulls images, reads secrets, writes logs
    this.ecsTaskExecutionRole = new iam.Role(this, 'EcsTaskExecutionRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      roleName: `${projectName}-ecs-task-execution`,
    });
    this.ecsTaskExecutionRole.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSTaskExecutionRolePolicy'),
    );

    // Task role: app's own calls — read the DATABASE_URL secret
    this.ecsTaskRole = new iam.Role(this, 'EcsTaskRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      roleName: `${projectName}-ecs-task`,
    });
    this.ecsTaskRole.addToPrincipalPolicy(
      new iam.PolicyStatement({
        actions: ['secretsmanager:GetSecretValue'],
        resources: [this.databaseUrlSecret.secretArn],
      }),
    );

    // Fargate task definition (256 CPU / 512 MiB) mirroring terraform/ecs.tf
    this.taskDef = new ecs.FargateTaskDefinition(this, 'BackendTaskDef', {
      cpu: 256,
      memoryLimitMiB: 512,
      family: `${projectName}-backend`,
      executionRole: this.ecsTaskExecutionRole,
      taskRole: this.ecsTaskRole,
    });
    cdk.Tags.of(this.taskDef).add('Name', `${projectName}-backend-task`);

    const container = this.taskDef.addContainer('backend', {
      image: ecs.ContainerImage.fromRegistry(`${this.ecrRepo.repositoryUri}:latest`),
      portMappings: [{ containerPort: 4000, protocol: ecs.Protocol.TCP }],
      environment: {
        PORT: '4000',
        CORS_ORIGIN: this.corsOrigin,
      },
      secrets: {
        DATABASE_URL: ecs.Secret.fromSecretsManager(this.databaseUrlSecret),
      },
      healthCheck: {
        command: ['CMD-SHELL', 'wget -qO- http://localhost:4000/health || exit 1'],
        interval: cdk.Duration.seconds(10),
        timeout: cdk.Duration.seconds(5),
        retries: 3,
        startPeriod: cdk.Duration.seconds(30),
      },
      logging: ecs.LogDrivers.awsLogs({ streamPrefix: 'backend', logGroup: this.backendLogGroup }),
    });

    // Fargate service (public IPs — no NAT gateway in this VPC)
    this.service = new ecs.FargateService(this, 'BackendService', {
      cluster: this.cluster,
      taskDefinition: this.taskDef,
      desiredCount: 1,
      serviceName: `${projectName}-backend`,
      assignPublicIp: true,
      securityGroups: [this.ecsSg],
      circuitBreaker: { enable: true, rollback: true },
    });
    cdk.Tags.of(this.service).add('Name', `${projectName}-backend`);

    // Attach the service to the existing ALB target group
    this.backendTg.addTarget(this.service.loadBalancerTarget({ containerName: 'backend', containerPort: 4000 }));

    // ALB -> ECS SG ingress on 4000
    this.ecsSg.addIngressRule(ec2.Peer.securityGroupId(this.alb.connections.securityGroups[0].securityGroupId), ec2.Port.tcp(4000), 'From ALB');

    new cdk.CfnOutput(this, 'AlbDnsName', {
      value: this.alb.loadBalancerDnsName,
      description: 'Public DNS name of the Application Load Balancer',
    });
    new cdk.CfnOutput(this, 'EcrRepositoryUrl', {
      value: this.ecrRepo.repositoryUri,
      description: 'URL of the ECR repository for the backend image',
    });
    new cdk.CfnOutput(this, 'EcsClusterName', {
      value: this.cluster.clusterName,
      description: 'Name of the ECS cluster',
    });
    new cdk.CfnOutput(this, 'EcsServiceName', {
      value: this.service.serviceName,
      description: 'Name of the ECS service',
    });
  }
}
