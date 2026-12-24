import { Stack, StackProps, RemovalPolicy, Tags, SecretValue, Duration, CfnOutput } from 'aws-cdk-lib';
import {
  ApplicationLoadBalancer,
  ApplicationTargetGroup,
  ApplicationListener,
  ListenerAction,
  ApplicationProtocol,
  TargetType,
  Protocol,
} from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import {
  FargateTaskDefinition,
  ContainerDefinition,
  LogDriver,
  HealthCheck,
  Cluster,
  ContainerImage,
  FargateService,
  Secret as EcsSecret,
  Protocol as Ec2Protocol,
} from 'aws-cdk-lib/aws-ecs';
import {
  Vpc,
  IpAddresses,
  SubnetType,
  SecurityGroup,
  Port,
  Peer,
} from 'aws-cdk-lib/aws-ec2';
import { Secret } from 'aws-cdk-lib/aws-secretsmanager';
import { Repository, TagMutability } from 'aws-cdk-lib/aws-ecr';
import { Role, ServicePrincipal, PolicyStatement, ManagedPolicy } from 'aws-cdk-lib/aws-iam';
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
  private readonly vpc!: Vpc;
  private readonly ecrRepository!: Repository;
  private readonly ecsTaskExecutionRole!: Role;
  private readonly ecsTaskRole!: Role;
  private readonly ecsServiceRole!: Role;
  private readonly databaseUrlSecret!: Secret;
  private readonly ecsSecurityGroup!: SecurityGroup;
  private readonly albSecurityGroup!: SecurityGroup;
  private readonly alb!: ApplicationLoadBalancer;
  private readonly targetGroup!: ApplicationTargetGroup;
  private readonly httpListener!: ApplicationListener;
  private readonly cluster!: Cluster;
  private readonly taskDefinition!: FargateTaskDefinition;
  private readonly service!: FargateService;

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

  this.vpc = new Vpc(this, "MainVpc", {
    ipAddresses: IpAddresses.cidr(this.vpcCidr),
    maxAzs: 2,
    natGateways: 0,
    subnetConfiguration: [
      {
        cidrMask: 24,
        name: "public",
        subnetType: SubnetType.PUBLIC,
      },
    ],
  });
  Tags.of(this.vpc).add("Name", `${this.project}-${this.environmentName}-vpc`);
  Tags.of(this.vpc).add("Project", this.project);
  Tags.of(this.vpc).add("Environment", this.environmentName);

  this.ecrRepository = new Repository(this, "BackendEcrRepository", {
    repositoryName: `${this.project}-${this.environmentName}-backend`,
    imageTagMutability: TagMutability.MUTABLE,
    imageScanOnPush: true,
    removalPolicy: RemovalPolicy.DESTROY
  });
  Tags.of(this.ecrRepository).add("Name", `${this.project}-${this.environmentName}-backend`);
  Tags.of(this.ecrRepository).add("Project", this.project);
  Tags.of(this.ecrRepository).add("Environment", this.environmentName);

  this.ecsTaskExecutionRole = new Role(this, "EcsTaskExecutionRole", {
    assumedBy: new ServicePrincipal("ecs-tasks.amazonaws.com"),
    managedPolicies: [
      ManagedPolicy.fromAwsManagedPolicyName(
        "service-role/AmazonECSTaskExecutionRolePolicy",
      ),
    ]
  });
  Tags.of(this.ecsTaskExecutionRole).add("Name", `${this.project}-${this.environmentName}-ecs-task-execution`);
  Tags.of(this.ecsTaskExecutionRole).add("Project", this.project);
  Tags.of(this.ecsTaskExecutionRole).add("Environment", this.environmentName);

  this.ecsTaskRole = new Role(this, "EcsTaskRole", {
    assumedBy: new ServicePrincipal("ecs-tasks.amazonaws.com")
  });
  Tags.of(this.ecsTaskRole).add("Name", `${this.project}-${this.environmentName}-ecs-task`);
  Tags.of(this.ecsTaskRole).add("Project", this.project);
  Tags.of(this.ecsTaskRole).add("Environment", this.environmentName);

  this.ecsServiceRole = new Role(this, "EcsServiceRole", {
    assumedBy: new ServicePrincipal("ecs.amazonaws.com"),
    managedPolicies: [
      ManagedPolicy.fromAwsManagedPolicyName(
        "service-role/AmazonECSServiceRole",
      ),
    ]
  });
  Tags.of(this.ecsServiceRole).add("Name", `${this.project}-${this.environmentName}-ecs-service`);
  Tags.of(this.ecsServiceRole).add("Project", this.project);
  Tags.of(this.ecsServiceRole).add("Environment", this.environmentName);

  this.databaseUrlSecret = new Secret(this, "DatabaseUrlSecret", {
    secretName: `${this.project}-${this.environmentName}-backend-database-url`,
    description: "Neon PostgreSQL connection string for the taskboard backend",
    secretStringValue: SecretValue.unsafePlainText(this.databaseUrl ?? ''),
    removalPolicy: RemovalPolicy.DESTROY
  });
  Tags.of(this.databaseUrlSecret).add("Name", `${this.project}-${this.environmentName}-backend-database-url`);
  Tags.of(this.databaseUrlSecret).add("Project", this.project);
  Tags.of(this.databaseUrlSecret).add("Environment", this.environmentName);
  this.databaseUrlSecret.grantRead(this.ecsTaskExecutionRole);

  this.ecsSecurityGroup = new SecurityGroup(this, "EcsSecurityGroup", {
    vpc: this.vpc,
    allowAllOutbound: true,
    description: "Security group for ECS Fargate tasks"
  });
  Tags.of(this.ecsSecurityGroup).add("Name", `${this.project}-${this.environmentName}-ecs`);
  Tags.of(this.ecsSecurityGroup).add("Project", this.project);
  Tags.of(this.ecsSecurityGroup).add("Environment", this.environmentName);

  this.albSecurityGroup = new SecurityGroup(this, "AlbSecurityGroup", {
    vpc: this.vpc,
    allowAllOutbound: true,
    description: "Security group for the Application Load Balancer"
  });
  Tags.of(this.albSecurityGroup).add("Name", `${this.project}-${this.environmentName}-alb`);
  Tags.of(this.albSecurityGroup).add("Project", this.project);
  Tags.of(this.albSecurityGroup).add("Environment", this.environmentName);

  this.albSecurityGroup.addIngressRule(Peer.anyIpv4(), Port.tcp(80), "Allow HTTP from anywhere");

this.alb = new ApplicationLoadBalancer(this, "MainAlb", {
vpc: this.vpc,
internetFacing: true,
securityGroup: this.albSecurityGroup,
});
Tags.of(this.alb).add("Name", `${this.project}-${this.environmentName}-alb`);
Tags.of(this.alb).add("Project", this.project);
Tags.of(this.alb).add("Environment", this.environmentName);

this.targetGroup = new ApplicationTargetGroup(this, "BackendTargetGroup", {
port: this.containerPort,
protocol: ApplicationProtocol.HTTP,
vpc: this.vpc,
targetType: TargetType.IP,
deregistrationDelay: Duration.seconds(0),
healthCheck: {
path: this.albTargetGroupHealthCheckPath,
port: this.albTargetGroupHealthCheckPort,
protocol: Protocol.HTTP,
healthyThresholdCount: 2,
unhealthyThresholdCount: 3,
timeout: Duration.seconds(5),
interval: Duration.seconds(30),
},
});
Tags.of(this.targetGroup).add("Name", `${this.project}-${this.environmentName}-backend`);
Tags.of(this.targetGroup).add("Project", this.project);
Tags.of(this.targetGroup).add("Environment", this.environmentName);

this.httpListener = new ApplicationListener(this, "HttpListener", {
loadBalancer: this.alb,
port: 80,
protocol: ApplicationProtocol.HTTP,
open: false,
});
this.httpListener.addAction("DefaultForward", {
action: ListenerAction.forward([this.targetGroup]),
});

this.cluster = new Cluster(this, "MainCluster", {
vpc: this.vpc,
containerInsights: true,
});
Tags.of(this.cluster).add("Name", `${this.project}-${this.environmentName}-backend`);
Tags.of(this.cluster).add("Project", this.project);
Tags.of(this.cluster).add("Environment", this.environmentName);

this.taskDefinition = new FargateTaskDefinition(this, "BackendTaskDefinition", {
cpu: this.taskCpu,
memoryLimitMiB: this.taskMemory,
executionRole: this.ecsTaskExecutionRole,
taskRole: this.ecsTaskRole,
});
Tags.of(this.taskDefinition).add("Name", `${this.project}-${this.environmentName}-backend`);
Tags.of(this.taskDefinition).add("Project", this.project);
Tags.of(this.taskDefinition).add("Environment", this.environmentName);

this.taskDefinition.addContainer("backend", {
image: ContainerImage.fromRegistry(this.ecrImageUri ?? ''),
portMappings: [{ containerPort: this.containerPort, protocol: Ec2Protocol.TCP }],
environment: {
PORT: this.containerPort.toString(),
CORS_ORIGIN: this.corsOrigin ?? '',
},
secrets: {
DATABASE_URL: EcsSecret.fromSecretsManager(this.databaseUrlSecret),
},
logging: LogDriver.awsLogs({ streamPrefix: "backend" }),
healthCheck: {
command: ["CMD-SHELL", `wget -qO- http://localhost:${this.containerPort}/health || exit 1`],
interval: Duration.seconds(30),
timeout: Duration.seconds(5),
retries: 3,
startPeriod: Duration.seconds(15),
},
});

this.service = new FargateService(this, "BackendService", {
cluster: this.cluster,
taskDefinition: this.taskDefinition,
desiredCount: this.taskCount,
securityGroups: [this.ecsSecurityGroup],
assignPublicIp: true,
});
Tags.of(this.service).add("Name", `${this.project}-${this.environmentName}-backend`);
Tags.of(this.service).add("Project", this.project);
Tags.of(this.service).add("Environment", this.environmentName);
this.service.attachToApplicationTargetGroup(this.targetGroup);

new CfnOutput(this, "EcrRepositoryUrl", {
value: this.ecrRepository.repositoryUri,
description: "URL of the backend ECR repository",
});
new CfnOutput(this, "EcrRepositoryArn", {
value: this.ecrRepository.repositoryArn,
description: "ARN of the backend ECR repository",
});
new CfnOutput(this, "DatabaseUrlSecretArn", {
value: this.databaseUrlSecret.secretArn,
description: "ARN of the Secrets Manager secret holding the database URL",
});
new CfnOutput(this, "DatabaseUrlSecretName", {
value: this.databaseUrlSecret.secretName,
description: "Name of the Secrets Manager secret holding the database URL",
});
new CfnOutput(this, "AlbDnsName", {
value: this.alb.loadBalancerDnsName,
description: "Public DNS name of the Application Load Balancer",
});
new CfnOutput(this, "AlbArn", {
value: this.alb.loadBalancerArn,
description: "ARN of the Application Load Balancer",
});
new CfnOutput(this, "EcsClusterName", {
value: this.cluster.clusterName,
description: "Name of the ECS cluster",
});
new CfnOutput(this, "EcsServiceName", {
value: this.service.serviceName,
description: "Name of the backend ECS service",
});
new CfnOutput(this, "TaskDefinitionArn", {
value: this.taskDefinition.taskDefinitionArn,
description: "ARN of the backend task definition",
});
}
}
