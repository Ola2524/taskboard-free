import {
  Stack,
  StackProps,
  RemovalPolicy,
  SecretValue,
  CfnOutput,
  Duration,
} from 'aws-cdk-lib';
import { Repository, TagMutability as ImageTagMutability } from 'aws-cdk-lib/aws-ecr';
import { Secret } from 'aws-cdk-lib/aws-secretsmanager';
import { PolicyStatement, Role, ManagedPolicy, ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import {
  ApplicationLoadBalancer,  ApplicationTargetGroup,
  ApplicationListener,
  ListenerAction,
  ApplicationProtocol,
  TargetType,
} from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import {
  Vpc,
  IpAddresses,
  SubnetConfiguration,
  SubnetType,
  SecurityGroup,
  Peer,
  Port,
} from 'aws-cdk-lib/aws-ec2';
import { Cluster, FargateTaskDefinition, ContainerImage, LogDriver, NetworkMode, FargateService, Secret as EcsSecret } from 'aws-cdk-lib/aws-ecs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { Construct } from 'constructs';

export class TaskboardStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    const projectName = this.node.tryGetContext('projectName') || 'taskboard';
    const environment = this.node.tryGetContext('environment') || 'dev';
    const containerPort = Number(this.node.tryGetContext('containerPort')) || 4000;
    const vpcCidr = this.node.tryGetContext('vpcCidr') || '10.0.0.0/16';
    const publicSubnetCidrs: string[] =
      this.node.tryGetContext('publicSubnetCidrs') || ['10.0.1.0/24', '10.0.2.0/24'];
    const fargateTaskCpu = Number(this.node.tryGetContext('fargateTaskCpu')) || 256;
    const fargateTaskMemory = Number(this.node.tryGetContext('fargateTaskMemory')) || 512;
    const corsOrigin = this.node.tryGetContext('corsOrigin') || '*';
    const fargateDesiredCount = Number(this.node.tryGetContext('fargateDesiredCount')) || 1;

    // VPC with public subnets only (no NAT gateway)
    const vpc = new Vpc(this, 'Vpc', {
      ipAddresses: IpAddresses.cidr(vpcCidr),
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: publicSubnetCidrs.map(
        (cidr, i): SubnetConfiguration => ({
          name: `Public${i + 1}`,
          subnetType: SubnetType.PUBLIC,
          cidrMask: 24,
        }),
      ),
    });

    // Security group for the ALB: allow HTTP and HTTPS from anywhere
    const albSg = new SecurityGroup(this, 'AlbSecurityGroup', {
      vpc,
      description: 'Allow HTTP/HTTPS inbound to the taskboard ALB',
      allowAllOutbound: true,
    });
    albSg.addIngressRule(Peer.anyIpv4(), Port.tcp(80), 'HTTP from anywhere');
    albSg.addIngressRule(Peer.anyIpv4(), Port.tcp(443), 'HTTPS from anywhere');

    // Internet-facing ALB in the public subnets
    const alb = new ApplicationLoadBalancer(this, 'Alb', {
      loadBalancerName: `${projectName}-${environment}-alb`,
      vpc,
      internetFacing: true,
      vpcSubnets: { subnetType: SubnetType.PUBLIC },
      securityGroup: albSg,
    });

    // Target group for the backend service
    const targetGroup = new ApplicationTargetGroup(this, 'BackendTargetGroup', {
      targetGroupName: 'taskboard-backend-tg',
      vpc,
      port: containerPort,
      protocol: ApplicationProtocol.HTTP,
      targetType: TargetType.IP,
      healthCheck: {
        path: '/health',
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
        timeout: Duration.seconds(5),
        interval: Duration.seconds(10),
      },
    });

    // HTTP listener forwarding all traffic to the target group
    new ApplicationListener(this, 'HttpListener', {
      loadBalancer: alb,
      port: 80,
      protocol: ApplicationProtocol.HTTP,
      defaultAction: ListenerAction.forward([targetGroup]),
    });

    // ECS cluster (Fargate)
    const cluster = new Cluster(this, 'EcsCluster', {
      clusterName: `${projectName}-${environment}-cluster`,
      vpc,
      enableFargateCapacityProviders: true,
    });

    // ECR repository for the backend container image
    const backendRepo = new Repository(this, 'BackendRepository', {
      repositoryName: `${projectName}-backend`,
      imageTagMutability: ImageTagMutability.MUTABLE,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // Allow the ECS execution role to pull images from the repository
    backendRepo.addToResourcePolicy(
      new PolicyStatement({
        actions: [
          'ecr:GetAuthorizationToken',
          'ecr:BatchGetImage',
          'ecr:BatchCheckLayerAvailability',
        ],
        principals: [
          Role.fromRoleArn(
            this,
            'EcsExecutionRole',
            this.node.tryGetContext('ecsExecutionRoleArn') ||
              `arn:aws:iam::${this.account}:role/taskboard-ecs-execution-role`,
          ),
        ],
      }),
    );

    // Secrets Manager secret holding the Neon Postgres DATABASE_URL
    const databaseSecret = new Secret(this, 'DatabaseUrlSecret', {
      secretName: `${projectName}-${environment}-database-url`,
      description: 'Neon Postgres DATABASE_URL for taskboard backend',
      secretStringValue: SecretValue.plainText(
        this.node.tryGetContext('databaseUrl') || 'postgresql://placeholder:placeholder@localhost:5432/taskboard',
      ),
    });

    // CloudWatch log group for the backend container
    const logGroup = new LogGroup(this, 'BackendLogGroup', {
      logGroupName: `${projectName}-${environment}-backend`,
      removalPolicy: RemovalPolicy.DESTROY,
      retention: RetentionDays.ONE_MONTH,
    });

    // Security group for the Fargate tasks
    const fargateSg = new SecurityGroup(this, 'FargateSecurityGroup', {
      vpc,
      description: 'Security group for taskboard backend Fargate tasks',
      allowAllOutbound: true,
    });
    fargateSg.addIngressRule(Peer.anyIpv4(), Port.tcp(containerPort), 'Backend port from ALB');

    // IAM execution role with the ECS task execution managed policy
    const executionRole = new Role(this, 'EcsTaskExecutionRole', {
      roleName: `${projectName}-ecs-execution-role`,
      assumedBy: new ServicePrincipal('ecs-tasks.amazonaws.com'),
      managedPolicies: [
        ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSTaskExecutionRolePolicy'),
      ],
    });

    // IAM task role allowed to read the database secret
    const taskRole = new Role(this, 'EcsTaskRole', {
      roleName: `${projectName}-ecs-task-role`,
      assumedBy: new ServicePrincipal('ecs-tasks.amazonaws.com'),
    });
    taskRole.addToPolicy(
      new PolicyStatement({
        actions: ['secretsmanager:GetSecretValue'],
        resources: [databaseSecret.secretArn],
      }),
    );

    // Fargate task definition (network mode is implicitly AWS_VPC for Fargate)
    const taskDefinition = new FargateTaskDefinition(this, 'BackendTaskDefinition', {
      cpu: fargateTaskCpu,
      memoryLimitMiB: fargateTaskMemory,
      executionRole,
      taskRole,
    });

    const container = taskDefinition.addContainer('backend', {
      image: ContainerImage.fromRegistry(
        this.node.tryGetContext('containerImage') || `${backendRepo.repositoryUri}:latest`,
      ),
      environment: {
        PORT: String(containerPort),
        CORS_ORIGIN: corsOrigin,
      },
      secrets: {
        DATABASE_URL: EcsSecret.fromSecretsManager(databaseSecret),
      },
      logging: LogDriver.awsLogs({ logGroup, streamPrefix: 'backend' }),
      healthCheck: {
        command: ['CMD-SHELL', `wget -qO- http://localhost:${containerPort}/health || exit 1`],
        interval: Duration.seconds(10),
        timeout: Duration.seconds(5),
        startPeriod: Duration.seconds(15),
        retries: 3,
      },
    });
    container.addPortMappings({ containerPort });

    // Fargate service attached to the existing ALB target group
    const service = new FargateService(this, 'BackendFargateService', {
      serviceName: `${projectName}-${environment}-backend`,
      cluster,
      taskDefinition,
      desiredCount: fargateDesiredCount,
      vpcSubnets: { subnetType: SubnetType.PUBLIC },
      securityGroups: [fargateSg],
      assignPublicIp: true,
    });
    service.attachToApplicationTargetGroup(targetGroup);

    // Outputs
    new CfnOutput(this, 'AlbDnsNameOutput', {
      exportName: `${projectName}-${environment}-alb-dns-name`,
      value: alb.loadBalancerDnsName,
      description: 'DNS name of the public ALB',
    });
    new CfnOutput(this, 'AlbZoneIdOutput', {
      exportName: `${projectName}-${environment}-alb-zone-id`,
      value: alb.loadBalancerCanonicalHostedZoneId,
      description: 'Route 53 zone ID of the ALB',
    });
    new CfnOutput(this, 'EcsClusterNameOutput', {
      exportName: `${projectName}-${environment}-ecs-cluster-name`,
      value: cluster.clusterName,
      description: 'Name of the ECS cluster',
    });
    new CfnOutput(this, 'EcrRepositoryUrlOutput', {
      exportName: `${projectName}-${environment}-ecr-repository-url`,
      value: backendRepo.repositoryUri,
      description: 'URL of the backend ECR repository',
    });
    new CfnOutput(this, 'DatabaseSecretArnOutput', {
      exportName: `${projectName}-${environment}-database-secret-arn`,
      value: databaseSecret.secretArn,
      description: 'ARN of the DATABASE_URL Secrets Manager secret',
    });
  }
}
