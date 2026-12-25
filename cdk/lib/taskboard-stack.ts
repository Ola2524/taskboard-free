import {
  Stack,
  StackProps,
  Duration,
  aws_ec2,
  aws_ecr as ecr,
  aws_ecs as ecs,
  aws_iam as iam,
  aws_logs as logs,
  aws_secretsmanager as secretsmanager,
} from 'aws-cdk-lib';
import { Construct } from 'constructs';

export interface TaskboardStackProps extends StackProps {}

export class TaskboardStack extends Stack {
  constructor(scope: Construct, id: string, props: TaskboardStackProps = {}) {
    super(scope, id, props);

    // Default VPC (matches the previous Terraform setup)
    // Represents the account's default VPC; override via environment variables.
    const vpc = aws_ec2.Vpc.fromVpcAttributes(this, 'DefaultVpc', {
      vpcId: process.env.VPC_ID ?? 'vpc-0123456789abcdef0',
      availabilityZones: ['us-east-1a', 'us-east-1b'],
      publicSubnetIds: [
        process.env.PUBLIC_SUBNET_1 ?? 'subnet-0123456789abcdef0',
        process.env.PUBLIC_SUBNET_2 ?? 'subnet-0123456789abcdef1',
      ],
    });

    // ECR repository for the backend image
    const repository = new ecr.Repository(this, 'BackendRepository', {
      repositoryName: 'taskboard-backend',
      imageTagMutability: ecr.TagMutability.MUTABLE,
      imageScanOnPush: true,
    });

    // Allow pull actions for all principals (mirrors the Terraform policy)
    repository.addToResourcePolicy(
      new iam.PolicyStatement({
        sid: 'AllowPull',
        effect: iam.Effect.ALLOW,
        principals: [new iam.AnyPrincipal()],
        actions: [
          'ecr:GetAuthorizationToken',
          'ecr:BatchCheckLayerAvailability',
          'ecr:GetDownloadUrlForLayer',
          'ecr:BatchGetImage',
        ],
      }),
    );

    // ECS task execution role
    const executionRole = new iam.Role(this, 'EcsTaskExecutionRole', {
      roleName: 'taskboard-ecs-task-execution-role',
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
    });
    executionRole.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName(
        'service-role/AmazonECSTaskExecutionRolePolicy',
      ),
    );

    // ECS task role
    const taskRole = new iam.Role(this, 'EcsTaskRole', {
      roleName: 'taskboard-ecs-task-role',
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
    });

    // Reference the EXISTING Secrets Manager secret by name instead of
    // creating a new one. The real DATABASE_URL must be stored in the
    // 'taskboard-database-url' secret by the operator, e.g.:
    //   aws secretsmanager put-secret-value \
    //     --secret-id taskboard-database-url \
    //     --secret-string "postgresql://user:pass@host:5432/db"
    const databaseUrlSecret = secretsmanager.Secret.fromSecretNameV2(
      this,
      'DatabaseUrlSecret',
      'taskboard-database-url',
    );
    databaseUrlSecret.grantRead(executionRole);

    // CloudWatch log group (mirrors /ecs/taskboard-backend, 30-day retention)
    const logGroup = new logs.LogGroup(this, 'BackendLogGroup', {
      logGroupName: '/ecs/taskboard-backend',
      retention: logs.RetentionDays.ONE_MONTH,
    });

    // ECS cluster with container insights (mirrors taskboard-cluster)
    const cluster = new ecs.Cluster(this, 'EcsCluster', {
      clusterName: 'taskboard-cluster',
      vpc,
      containerInsights: true,
    });

    // Fargate task definition (mirrors 256 CPU / 512 MB, awsvpc network mode)
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'TaskDefinition', {
      family: 'taskboard',
      cpu: 256,
      memoryLimitMiB: 512,
      executionRole,
      taskRole,
    });

    // Backend container (mirrors ghcr image, port 3000, env/secret, awslogs)
    const container = taskDefinition.addContainer('BackendContainer', {
      containerName: 'taskboard',
      image: ecs.ContainerImage.fromRegistry('ghcr.io/taskboard/backend:latest'),
      logging: ecs.LogDriver.awsLogs({
        logGroup,
        streamPrefix: 'ecs',
      }),
      environment: {
        PORT: '4000',
      },
      secrets: {
        DATABASE_URL: ecs.Secret.fromSecretsManager(databaseUrlSecret),
      },
      portMappings: [{ containerPort: 3000, protocol: ecs.Protocol.TCP }],
      healthCheck: {
        command: ['CMD-SHELL', 'wget -qO- http://localhost:3000/health || exit 1'],
        interval: Duration.seconds(10),
        timeout: Duration.seconds(5),
        retries: 3,
      },
    });
    void container;

    // Fargate service (mirrors desired_count 1, public subnets, public IP)
    const service = new ecs.FargateService(this, 'EcsService', {
      serviceName: 'taskboard',
      cluster,
      taskDefinition,
      desiredCount: 1,
      assignPublicIp: true,
      vpcSubnets: { subnetType: aws_ec2.SubnetType.PUBLIC },
    });
    void service;
  }
}
