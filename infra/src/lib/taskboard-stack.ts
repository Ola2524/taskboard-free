import { Stack, StackProps, Duration, RemovalPolicy, CfnOutput } from 'aws-cdk-lib';
import { Repository, TagStatus } from 'aws-cdk-lib/aws-ecr';
import { Cluster, ContainerImage, FargateTaskDefinition, FargateService, Protocol, Secret, LogDrivers } from 'aws-cdk-lib/aws-ecs';
import { ApplicationLoadBalancer, ApplicationTargetGroup, ApplicationProtocol, ApplicationListener, ListenerAction, HealthCheck } from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { Secret as SecretsManagerSecret, ISecret } from 'aws-cdk-lib/aws-secretsmanager';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Vpc, SubnetType, SecurityGroup, Peer, Port } from 'aws-cdk-lib/aws-ec2';
import { Construct } from 'constructs';

class TaskboardStack extends Stack {
  vpc: Vpc;
  taskDefinition: FargateTaskDefinition;
  logGroup: LogGroup;
  ecrRepository: Repository;
  ecsCluster: Cluster;
  alb: ApplicationLoadBalancer;
  targetGroup: ApplicationTargetGroup;
  ecsService: FargateService;
  executionRole: iam.Role;
  taskRole: iam.Role;
  databaseUrlSecret: ISecret;
  corsOriginSecret: ISecret;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    this.vpc = new Vpc(this, 'TaskboardVpc', {
      vpcName: 'taskboard-vpc',
      cidr: '10.0.0.0/16',
      maxAzs: 2,
      subnetConfiguration: [
        { name: 'Public', subnetType: SubnetType.PUBLIC },
        { name: 'Public2', subnetType: SubnetType.PUBLIC }
      ],
      enableDnsHostnames: true,
      enableDnsSupport: true
    });

    this.ecrRepository = new Repository(this, 'TaskboardEcrRepository', {
      repositoryName: 'taskboard-backend',
      imageScanOnPush: true,
      lifecycleRules: [{ maxImageAge: Duration.days(30), tagStatus: TagStatus.ANY }]
    });

    this.logGroup = new LogGroup(this, 'TaskboardLogGroup', {
      logGroupName: '/ecs/taskboard-backend',
      retention: RetentionDays.TWO_WEEKS,
      removalPolicy: RemovalPolicy.DESTROY
    });

    this.ecsCluster = new Cluster(this, 'TaskboardEcsCluster', {
      clusterName: 'taskboard-backend',
      vpc: this.vpc,
      containerInsights: true
    });

    // Reference the EXISTING secret by name - the stack does not generate it.
    // The user must store the DATABASE_URL value in it, e.g.:
    //   aws secretsmanager put-secret-value --secret-id taskboard-database-url \
    //     --secret-string "postgresql://user:password@host:5432/taskboard"
    this.databaseUrlSecret = SecretsManagerSecret.fromSecretNameV2(
      this,
      'TaskboardDatabaseUrlSecret',
      'taskboard-database-url'
    );

    // Reference the EXISTING secret by name - the user stores the CORS_ORIGIN value in it, e.g.:
    //   aws secretsmanager put-secret-value --secret-id taskboard-cors-origin \
    //     --secret-string "https://your-frontend-domain"
    this.corsOriginSecret = SecretsManagerSecret.fromSecretNameV2(
      this,
      'TaskboardCorsOriginSecret',
      'taskboard-cors-origin'
    );

    const ecsAssumeRolePolicy = new iam.PolicyDocument({
      statements: [new iam.PolicyStatement({
        actions: ['sts:AssumeRole'],
        principals: [new iam.ServicePrincipal('ecs-tasks.amazonaws.com')],
        conditions: { StringEquals: { 'aws:SourceArn': 'arn:aws:ecs:' + this.region + ':' + this.account + ':cluster/taskboard-backend' } }
      })]
    });
    const ecsAssumePrincipal = new iam.ServicePrincipal('ecs-tasks.amazonaws.com').withConditions({
      StringEquals: { 'aws:SourceArn': 'arn:aws:ecs:' + this.region + ':' + this.account + ':cluster/taskboard-backend' }
    });

    this.executionRole = new iam.Role(this, 'TaskboardEcsTaskExecutionRole', {
      roleName: 'taskboard-ecs-task-execution-role',
      assumedBy: ecsAssumePrincipal
    });
    this.executionRole.addToPolicy(new iam.PolicyStatement({
      actions: ['ecr:GetAuthorizationToken', 'ecr:BatchCheckLayerAvailability', 'ecr:GetDownloadUrlForLayer', 'ecr:BatchGetImage'],
      resources: ['*']
    }));
    this.executionRole.addToPolicy(new iam.PolicyStatement({
      actions: ['logs:CreateLogStream', 'logs:PutLogEvents'],
      resources: [this.logGroup.logGroupArn]
    }));
    this.executionRole.addToPolicy(new iam.PolicyStatement({
      actions: ['secretsmanager:GetSecretValue'],
      resources: [this.databaseUrlSecret.secretArn, this.corsOriginSecret.secretArn]
    }));

    this.taskRole = new iam.Role(this, 'TaskboardEcsTaskRole', {
      roleName: 'taskboard-ecs-task-role',
      assumedBy: ecsAssumePrincipal
    });
    this.taskRole.addToPolicy(new iam.PolicyStatement({
      actions: ['secretsmanager:GetSecretValue'],
      resources: [this.databaseUrlSecret.secretArn, this.corsOriginSecret.secretArn]
    }));

    this.taskDefinition = new FargateTaskDefinition(this, 'TaskboardTaskDefinition', {
      cpu: 256,
      memoryLimitMiB: 512,
      family: 'taskboard-backend',
      executionRole: this.executionRole,
      taskRole: this.taskRole
    });

    this.taskDefinition.addContainer('backend', {
      containerName: 'backend',
      image: ContainerImage.fromRegistry('ghcr.io/Ola2524/taskboard-backend:latest'),
      portMappings: [{ containerPort: 4000, protocol: Protocol.TCP }],
      environment: { PORT: '4000' },
      secrets: {
        DATABASE_URL: Secret.fromSecretsManager(this.databaseUrlSecret, 'DATABASE_URL'),
        CORS_ORIGIN: Secret.fromSecretsManager(this.corsOriginSecret, 'CORS_ORIGIN')
      },
      logging: LogDrivers.awsLogs({ streamPrefix: 'backend', logGroup: this.logGroup }),
      healthCheck: {
        command: ['CMD-SHELL', 'wget --no-verbose --tries=1 --spider http://localhost:4000/health || exit 1'],
        interval: Duration.seconds(10),
        timeout: Duration.seconds(5),
        retries: 3,
        startPeriod: Duration.seconds(30)
      }
    });

    const albSecurityGroup = new SecurityGroup(this, 'TaskboardAlbSecurityGroup', {
      securityGroupName: 'taskboard-alb-sg',
      vpc: this.vpc,
      allowAllOutbound: true,
      description: 'Security group for the taskboard ALB'
    });
    albSecurityGroup.addIngressRule(Peer.anyIpv4(), Port.tcp(80), 'HTTP from internet');
    albSecurityGroup.addIngressRule(Peer.anyIpv4(), Port.tcp(443), 'HTTPS from internet');

    const backendSecurityGroup = new SecurityGroup(this, 'TaskboardBackendSecurityGroup', {
      securityGroupName: 'taskboard-backend-sg',
      vpc: this.vpc,
      allowAllOutbound: true,
      description: 'Security group for the taskboard backend service'
    });
    backendSecurityGroup.addIngressRule(albSecurityGroup, Port.tcp(4000), 'Backend port from ALB');

    this.alb = new ApplicationLoadBalancer(this, 'TaskboardAlb', {
      loadBalancerName: 'taskboard-alb',
      vpc: this.vpc,
      internetFacing: true,
      securityGroup: albSecurityGroup,
      dropInvalidHeaderFields: true
    });

    this.targetGroup = new ApplicationTargetGroup(this, 'TaskboardTargetGroup', {
      targetGroupName: 'taskboard-backend-tg',
      port: 4000,
      protocol: ApplicationProtocol.HTTP,
      vpc: this.vpc,
      targets: [],
      healthCheck: {
        path: '/health',
        healthyHttpCodes: '200,201,202,203,204,206,301,302,303,304',
        interval: Duration.seconds(10),
        timeout: Duration.seconds(5),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3
      }
    });

    new ApplicationListener(this, 'TaskboardHttpListener', {
      loadBalancer: this.alb,
      port: 80,
      protocol: ApplicationProtocol.HTTP,
      open: false,
      defaultAction: ListenerAction.forward([this.targetGroup])
    });

    this.ecsService = new FargateService(this, 'TaskboardFargateService', {
      serviceName: 'taskboard-backend',
      cluster: this.ecsCluster,
      taskDefinition: this.taskDefinition,
      desiredCount: 1,
      assignPublicIp: true,
      securityGroups: [backendSecurityGroup]
    });
    this.targetGroup.addTarget(this.ecsService);

  const albDnsNameOutput = new CfnOutput(this, 'AlbDnsNameOutput', { description: 'DNS name of the public application load balancer', value: this.alb.loadBalancerDnsName });
  albDnsNameOutput.overrideLogicalId('AlbDnsName');
  const ecrRepositoryUrlOutput = new CfnOutput(this, 'EcrRepositoryUrlOutput', { description: 'URL of the ECR repository for the backend image', value: this.ecrRepository.repositoryUri });
  ecrRepositoryUrlOutput.overrideLogicalId('EcrRepositoryUrl');
  const ecsServiceNameOutput = new CfnOutput(this, 'EcsServiceNameOutput', { description: 'Name of the ECS service running the backend', value: this.ecsService.serviceName });
  ecsServiceNameOutput.overrideLogicalId('EcsServiceName');
  const vpcIdOutput = new CfnOutput(this, 'VpcIdOutput', { description: 'ID of the VPC hosting the application', value: this.vpc.vpcId });
  vpcIdOutput.overrideLogicalId('VpcId');
}
}

export { TaskboardStack };
