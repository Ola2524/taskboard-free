import { Stack, StackProps, CfnOutput, RemovalPolicy, Duration, Tags } from 'aws-cdk-lib';
import { Vpc, SubnetType, IpAddresses, SecurityGroup, Peer, Port } from 'aws-cdk-lib/aws-ec2';
import { Cluster, ContainerImage, FargateTaskDefinition, FargateService, LogDrivers, Protocol } from 'aws-cdk-lib/aws-ecs';
import {
  ApplicationLoadBalancer,
  ApplicationProtocol,
  ApplicationTargetGroup,
  ListenerAction,
  Protocol as ElbProtocol,
  TargetType,
} from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { ManagedPolicy, PolicyStatement, Role, ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import { Bucket, BucketEncryption, BlockPublicAccess } from 'aws-cdk-lib/aws-s3';
import { Key } from 'aws-cdk-lib/aws-kms';
import { Table, AttributeType, BillingMode } from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

export class TaskboardStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);
    Tags.of(this).add('Project', 'taskboard');
    Tags.of(this).add('ManagedBy', 'cdk');

    const vpc = new Vpc(this, 'TaskboardVpc', {
      maxAzs: 2,
      // ipV4Cidr: '10.0.0.0/16' — deprecated alias; ipAddresses is the current API
      ipAddresses: IpAddresses.cidr('10.0.0.0/16'),
      natGateways: 0,
      // Defaults in CDK, but set explicitly for clarity
      enableDnsSupport: true,
      enableDnsHostnames: true,
      subnetConfiguration: [
        { name: 'public', subnetType: SubnetType.PUBLIC, cidrMask: 24 },
        { name: 'private', subnetType: SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
    });

    const albSg = new SecurityGroup(this, 'AlbSecurityGroup', { vpc, allowAllOutbound: true });
    albSg.addIngressRule(Peer.anyIpv4(), Port.tcp(80), 'HTTP');
    albSg.addIngressRule(Peer.anyIpv4(), Port.tcp(443), 'HTTPS');

    const backendSg = new SecurityGroup(this, 'BackendSecurityGroup', { vpc, allowAllOutbound: true });
    backendSg.addIngressRule(albSg, Port.tcp(4000), 'App traffic from ALB');
    backendSg.addIngressRule(Peer.ipv4('0.0.0.0/0'), Port.tcp(22), 'SSH');

    const dbSg = new SecurityGroup(this, 'DbSecurityGroup', { vpc, allowAllOutbound: true });
    dbSg.addIngressRule(backendSg, Port.tcp(5432), 'Postgres from backend');

    // Defaults in CDK, but set explicitly for clarity
    new CfnOutput(this, 'StackName', {
      value: this.stackName,
    });

    new CfnOutput(this, 'VpcId', {
      value: vpc.vpcId,
    });

    new CfnOutput(this, 'PublicSubnetIds', {
      value: vpc.publicSubnets.map(s => s.subnetId).join(','),
    });

    new CfnOutput(this, 'PrivateSubnetIds', {
      value: vpc.privateSubnets.map(s => s.subnetId).join(','),
    });

    new CfnOutput(this, 'BackendSecurityGroupId', { value: backendSg.securityGroupId });
    new CfnOutput(this, 'AlbSecurityGroupId', { value: albSg.securityGroupId });
    new CfnOutput(this, 'DbSecurityGroupId', { value: dbSg.securityGroupId });

    // ---------- Terraform state backend ----------
    const stateBucket = new Bucket(this, 'TfStateBucket', {
      bucketName: 'taskboard-cdk-state',
      encryption: BucketEncryption.KMS,
      encryptionKey: new Key(this, 'TfStateKey', { enableKeyRotation: true }),
      enforceSSL: true,
      blockPublicAccess: BlockPublicAccess.BLOCK_ALL,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    const stateLockTable = new Table(this, 'TfStateLockTable', {
      tableName: 'taskboard-cdk-state-lock',
      partitionKey: { name: 'LockID', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      removalPolicy: RemovalPolicy.RETAIN,
    });

    new CfnOutput(this, 'StateBucketName', { value: stateBucket.bucketName });
    new CfnOutput(this, 'StateLockTableName', { value: stateLockTable.tableName });

    // ---------- Logging ----------
    const backendLogGroup = new LogGroup(this, 'BackendLogGroup', {
      logGroupName: '/ecs/taskboard-backend',
      retention: RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    // ---------- ECS Cluster ----------
    const cluster = new Cluster(this, 'TaskboardCluster', {
      vpc,
      clusterName: 'taskboard-dev',
      containerInsights: true,
    });

    // ---------- Task Definition ----------
    const executionRole = new Role(this, 'EcsTaskExecutionRole', {
      assumedBy: new ServicePrincipal('ecs-tasks.amazonaws.com'),
      roleName: 'taskboard-ecs-task-execution-role',
    });
    executionRole.addManagedPolicy(
      ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSTaskExecutionRolePolicy'),
    );
    executionRole.addToPolicy(
      new PolicyStatement({ actions: ['ecr:GetAuthorizationToken'], resources: ['*'] }),
    );

    const taskDef = new FargateTaskDefinition(this, 'BackendTaskDefinition', {
      cpu: 256,
      memoryLimitMiB: 512,
      executionRole,
    });

    taskDef.addContainer('backend', {
      image: ContainerImage.fromRegistry('ghcr.io/ola2524/taskboard-backend:latest'),
      portMappings: [{ containerPort: 4000, protocol: Protocol.TCP }],
      environment: {
        DATABASE_URL: 'placeholder',
        PORT: '4000',
        CORS_ORIGIN: '*',
        NODE_ENV: 'production',
      },
      logging: LogDrivers.awsLogs({
        streamPrefix: 'taskboard-backend',
        logGroup: backendLogGroup,
      }),
      healthCheck: {
        command: ['CMD-SHELL', 'wget -qO- http://127.0.0.1:4000/health || exit 1'],
        interval: Duration.seconds(10),
        timeout: Duration.seconds(3),
        startPeriod: Duration.seconds(15),
        retries: 3,
      },
    });

    // ---------- Application Load Balancer ----------
    const alb = new ApplicationLoadBalancer(this, 'TaskboardAlb', {
      vpc,
      internetFacing: true,
      securityGroup: albSg,
      loadBalancerName: 'taskboard-alb',
    });

    const targetGroup = new ApplicationTargetGroup(this, 'BackendTargetGroup', {
      vpc,
      port: 4000,
      protocol: ApplicationProtocol.HTTP,
      targetType: TargetType.IP,
      healthCheck: {
        path: '/health',
        port: '4000',
        protocol: ElbProtocol.HTTP,
        healthyHttpCodes: '200',
        interval: Duration.seconds(10),
        timeout: Duration.seconds(5),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
      },
      deregistrationDelay: Duration.seconds(30),
    });

    alb.addListener('HttpListener', {
      port: 80,
      protocol: ApplicationProtocol.HTTP,
      open: false,
      defaultAction: ListenerAction.forward([targetGroup]),
    });

    // ---------- ECS Fargate Service ----------
    const service = new FargateService(this, 'BackendService', {
      cluster,
      taskDefinition: taskDef,
      desiredCount: 1,
      serviceName: 'taskboard-backend',
      assignPublicIp: false,
      securityGroups: [backendSg],
      minHealthyPercent: 100,
      circuitBreaker: { rollback: true },
    });
    service.attachToApplicationTargetGroup(targetGroup);

    new CfnOutput(this, 'EcsClusterName', { value: cluster.clusterName });
    new CfnOutput(this, 'AlbDnsName', { value: alb.loadBalancerDnsName });
    new CfnOutput(this, 'BackendServiceName', { value: service.serviceName });
  }
}
