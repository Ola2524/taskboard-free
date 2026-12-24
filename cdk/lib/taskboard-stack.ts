import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import { Construct } from 'constructs';
import { Vpc, SubnetType, SubnetSelection } from 'aws-cdk-lib/aws-ec2';
import { Repository, TagMutability } from 'aws-cdk-lib/aws-ecr';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as logs from 'aws-cdk-lib/aws-logs';

export interface TaskboardStackProps extends cdk.StackProps {
  project?: string;
  environment?: string;
}

export class TaskboardStack extends cdk.Stack {
  public readonly vpc: Vpc;
  public readonly publicSubnets: SubnetSelection;

  constructor(scope: Construct, id: string, props: TaskboardStackProps = {}) {
    super(scope, id, props);

    const project = props.project ?? 'taskboard';
    const environment = props.environment ?? 'prod';

    // VPC with 2 public subnets, no NAT gateway
    this.vpc = new Vpc(this, 'MainVpc', {
      maxAzs: 2,
      subnetConfiguration: [
        {
          name: `${project}-${environment}-public`,
          subnetType: SubnetType.PUBLIC,
          cidrMask: 24,
        },
      ],
      natGateways: 0,
      enableDnsHostnames: true,
      enableDnsSupport: true,
    });

    cdk.Tags.of(this.vpc).add('Name', `${project}-${environment}-vpc`);
    cdk.Tags.of(this.vpc).add('Environment', environment);

    // ECR repository for the backend image
    const ecrRepo = new Repository(this, 'BackendEcrRepository', {
      repositoryName: `${project}-backend`,
      imageTagMutability: TagMutability.MUTABLE,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      emptyOnDelete: true,
    });
    cdk.Tags.of(ecrRepo).add('Name', `${project}-backend`);
    cdk.Tags.of(ecrRepo).add('Environment', environment);

    // Allow pull access to the ECR repository
    ecrRepo.addToResourcePolicy(
      new iam.PolicyStatement({
        effect: iam.Effect.ALLOW,
        principals: [new iam.AnyPrincipal()],
        actions: [
          'ecr:GetAuthorizationToken',
          'ecr:BatchGetImage',
          'ecr:GetDownloadUrlForLayer',
        ],
        resources: [ecrRepo.repositoryArn],
      })
    );

  // ECS task execution role
const taskExecutionRole = new iam.Role(this, 'EcsTaskExecutionRole', {
  roleName: `${project}-${environment}-ecs-task-execution`,
  assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
  managedPolicies: [
    iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSTaskExecutionRolePolicy'),
  ],
});

// Allow the execution role to read the database URL secret
const secretsManagerSecret = new secretsmanager.Secret(this, 'DatabaseUrlSecret', {
  secretName: 'taskboard/database-url',
  generateSecretString: {
    secretStringTemplate: JSON.stringify({}),
    generateStringKey: 'unused',
    excludeCharacters: '"@/\\',
  },
});

taskExecutionRole.addToPolicy(
  new iam.PolicyStatement({
    effect: iam.Effect.ALLOW,
    actions: ['secretsmanager:GetSecretValue'],
    resources: [secretsManagerSecret.secretArn],
  })
);

// ECS task role
const taskRole = new iam.Role(this, 'EcsTaskRole', {
  roleName: `${project}-${environment}-ecs-task`,
  assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
});

// ECS service role
const serviceRole = new iam.Role(this, 'EcsServiceRole', {
  roleName: `${project}-${environment}-ecs-service`,
  assumedBy: new iam.ServicePrincipal('ecs.amazonaws.com'),
  managedPolicies: [
    iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSServiceRolePolicy'),
  ],
});

    this.publicSubnets = {
        subnetType: SubnetType.PUBLIC,
      };

    // Security group for the ALB
    const albSecurityGroup = new ec2.SecurityGroup(this, 'AlbSecurityGroup', {
      vpc: this.vpc,
      securityGroupName: `${project}-${environment}-alb-sg`,
      description: 'Security group for the application load balancer',
      allowAllOutbound: true,
    });

    albSecurityGroup.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80), 'HTTP');
    albSecurityGroup.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), 'HTTPS');

    // Security group for ECS tasks
    const ecsSecurityGroup = new ec2.SecurityGroup(this, 'EcsSecurityGroup', {
      vpc: this.vpc,
      securityGroupName: `${project}-${environment}-ecs-sg`,
      description: 'Security group for the ECS tasks',
      allowAllOutbound: true,
    });

    // ALB
    const alb = new elbv2.ApplicationLoadBalancer(this, 'MainAlb', {
      vpc: this.vpc,
      loadBalancerName: `${project}-${environment}-alb`,
      internetFacing: true,
      securityGroup: albSecurityGroup,
      vpcSubnets: this.publicSubnets,
    });
    cdk.Tags.of(alb).add('Name', `${project}-${environment}-alb`);

    // Target group
    const targetGroup = new elbv2.ApplicationTargetGroup(this, 'BackendTargetGroup', {
      port: 4000,
      protocol: elbv2.ApplicationProtocol.HTTP,
      vpc: this.vpc,
      targetGroupName: `${project}-${environment}-backend`,
      healthCheck: {
        path: '/health',
        port: '4000',
        protocol: elbv2.Protocol.HTTP,
        healthyHttpCodes: '200',
        interval: cdk.Duration.seconds(30),
        timeout: cdk.Duration.seconds(5),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
      },
    });
    cdk.Tags.of(targetGroup).add('Name', `${project}-${environment}-backend-tg`);

    // HTTP listener
    const httpListener = alb.addListener('HttpListener', {
      port: 80,
      protocol: elbv2.ApplicationProtocol.HTTP,
      open: false,
      defaultTargetGroups: [targetGroup],
    });

    // CloudWatch log group for backend containers
    const logGroup = new logs.LogGroup(this, 'BackendLogGroup', {
      logGroupName: `/ecs/${project}-${environment}/backend`,
      retention: logs.RetentionDays.ONE_MONTH,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });
    cdk.Tags.of(logGroup).add('Name', `${project}-${environment}-backend-logs`);

    // ECS cluster
    const cluster = new ecs.Cluster(this, 'MainCluster', {
      vpc: this.vpc,
      clusterName: `${project}-${environment}`,
      containerInsightsV2: ecs.ContainerInsights.ENABLED,
    });
    cdk.Tags.of(cluster).add('Name', `${project}-${environment}-cluster`);

    // Fargate task definition
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'BackendTaskDefinition', {
      family: `${project}-${environment}-backend`,
      cpu: 256,
      memoryLimitMiB: 512,
      executionRole: taskExecutionRole,
      taskRole: taskRole,
    });
    cdk.Tags.of(taskDefinition).add('Name', `${project}-${environment}-backend-task`);

    // Backend container
    const container = taskDefinition.addContainer('BackendContainer', {
      image: ecs.ContainerImage.fromEcrRepository(ecrRepo, 'latest'),
      containerName: 'backend',
      portMappings: [{ containerPort: 4000, protocol: ecs.Protocol.TCP }],
      environment: {
        PORT: '4000',
        CORS_ORIGIN: 'https://taskboard.vercel.app',
      },
      secrets: {
        DATABASE_URL: ecs.Secret.fromSecretsManager(secretsManagerSecret, 'DATABASE_URL'),
      },
      logging: ecs.LogDrivers.awsLogs({ streamPrefix: 'backend', logGroup }),
    });

    // Fargate service
    const service = new ecs.FargateService(this, 'BackendService', {
      cluster,
      taskDefinition,
      serviceName: `${project}-${environment}-backend`,
      desiredCount: 1,
      assignPublicIp: true,
      securityGroups: [ecsSecurityGroup],
      vpcSubnets: this.publicSubnets,
    });
    cdk.Tags.of(service).add('Name', `${project}-${environment}-backend-service`);

    targetGroup.addTarget(service);
  }
}
