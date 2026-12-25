import { CfnOutput, RemovalPolicy, Stack, StackProps } from "aws-cdk-lib";
import {
  Peer,
  Port,
  SecurityGroup,
  SubnetType,
  Vpc,
} from "aws-cdk-lib/aws-ec2";
import {
  Effect,
  PolicyStatement,
  Role,
  ServicePrincipal,
} from "aws-cdk-lib/aws-iam";
import {
  Repository,
  TagMutability,
} from "aws-cdk-lib/aws-ecr";
import { ISecret, Secret } from "aws-cdk-lib/aws-secretsmanager";
import {
  ApplicationListener,
  ApplicationLoadBalancer,
  ApplicationProtocol,
  ApplicationTargetGroup,
  ListenerAction,
  Protocol as Elbv2Protocol,
  TargetType,
} from "aws-cdk-lib/aws-elasticloadbalancingv2";
import {
  Cluster,
  ContainerDefinition,
  ContainerImage,
  FargateService,
  FargateTaskDefinition,
  LogDriver,
  Protocol,
  Secret as EcsSecret,
} from "aws-cdk-lib/aws-ecs";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import { Duration } from "aws-cdk-lib";
import { Construct } from "constructs";

export class TaskboardStack extends Stack {
  public readonly vpc: Vpc;
  public readonly repository: Repository;
  public readonly secret: ISecret;
  public readonly ecsTaskRole: Role;
  public readonly ecsServiceRole: Role;
  public readonly albRole: Role;
  public readonly albSg: SecurityGroup;
  public readonly ecsSg: SecurityGroup;
  public readonly alb: ApplicationLoadBalancer;
  public readonly targetGroup: ApplicationTargetGroup;
  public readonly cluster: Cluster;
  public readonly taskDefinition: FargateTaskDefinition;
  public readonly service: FargateService;

  // Context values kept as readonly properties for downstream use
  public readonly project: string;
  public readonly envName: string;
  public readonly vpcCidr: string;
  public readonly publicSubnetCidrs: string[];
  public readonly containerPort: number;
  public readonly taskCpu: number;
  public readonly taskMemory: number;
  public readonly taskCount: number;
  public readonly ecrImageTag: string;
  public readonly corsOrigin: string;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    this.project = this.node.tryGetContext("project") ?? "taskboard";
    this.envName = this.node.tryGetContext("envName") ?? "prod";
    this.vpcCidr = this.node.tryGetContext("vpcCidr") ?? "10.0.0.0/16";
    this.publicSubnetCidrs =
      (this.node.tryGetContext("publicSubnetCidrs") as string[] | undefined) ??
      ["10.0.1.0/24", "10.0.2.0/24"];
    this.containerPort = this.node.tryGetContext("containerPort") ?? 4000;
    this.taskCpu = this.node.tryGetContext("taskCpu") ?? 256;
    this.taskMemory = this.node.tryGetContext("taskMemory") ?? 512;
    this.taskCount = this.node.tryGetContext("taskCount") ?? 1;
    this.ecrImageTag = this.node.tryGetContext("ecrImageTag") ?? "latest";
    this.corsOrigin = this.node.tryGetContext("corsOrigin") ?? "*";

    this.vpc = new Vpc(this, "Vpc", {
      cidr: this.vpcCidr,
      maxAzs: 2,
      subnetConfiguration: [
        {
          subnetType: SubnetType.PUBLIC,
          cidrMask: 24,
          name: "public",
        },
      ],
    });

    this.repository = new Repository(this, "BackendRepository", {
      repositoryName: `${this.project}-backend`,
      imageScanOnPush: true,
      imageTagMutability: TagMutability.MUTABLE,
    });

    // Reference the EXISTING secret by name - the connection string is stored
    // by the operator (e.g. `aws secretsmanager put-secret-value`), so the
    // stack must not generate a random value for it.
    this.secret = Secret.fromSecretNameV2(
      this,
      "DatabaseUrlSecret",
      `${this.project}-${this.envName}-database-url`
    );

    this.ecsTaskRole = new Role(this, "EcsTaskRole", {
      assumedBy: new ServicePrincipal("ecs-tasks.amazonaws.com"),
    });
    this.ecsTaskRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["secretsmanager:GetSecretValue"],
        resources: [this.secret.secretArn],
      })
    );

    this.ecsServiceRole = new Role(this, "EcsServiceRole", {
      assumedBy: new ServicePrincipal("ecs.amazonaws.com"),
    });
    this.ecsServiceRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: [
          "ecr:GetAuthorizationToken",
          "ecr:BatchCheckLayerAvailability",
          "ecr:GetDownloadUrlForLayer",
          "ecr:BatchGetImage",
        ],
        resources: [
          this.repository.repositoryArn,
          `${this.repository.repositoryArn}/*`,
        ],
      })
    );
    this.ecsServiceRole.addToPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: [
          "logs:CreateLogStream",
          "logs:PutLogEvents",
          "logs:CreateLogGroup",
        ],
        resources: [`arn:aws:logs:*:*:log-group:/ecs/${this.project}/*`],
      })
    );

    this.albRole = new Role(this, "AlbRole", {
      assumedBy: new ServicePrincipal("elasticloadbalancing.amazonaws.com"),
    });

    this.albSg = new SecurityGroup(this, "AlbSecurityGroup", {
      vpc: this.vpc,
      description: "ALB security group",
      allowAllOutbound: true,
    });
    this.albSg.addIngressRule(
      Peer.ipv4("0.0.0.0/0"),
      Port.tcp(80),
      "HTTP from anywhere"
    );

    this.ecsSg = new SecurityGroup(this, "EcsSecurityGroup", {
      vpc: this.vpc,
      description: "ECS tasks security group",
      allowAllOutbound: true,
    });
    this.ecsSg.addIngressRule(
      this.albSg,
      Port.tcp(this.containerPort),
      "Traffic from ALB"
    );

    this.targetGroup = new ApplicationTargetGroup(this, "BackendTargetGroup", {
      port: this.containerPort,
      protocol: ApplicationProtocol.HTTP,
      vpc: this.vpc,
      targetType: TargetType.IP,
      deregistrationDelay: Duration.seconds(30),
      healthCheck: {
        path: "/health",
        port: "traffic-port",
        protocol: Elbv2Protocol.HTTP,
        healthyHttpCodes: "200",
        interval: Duration.seconds(10),
        timeout: Duration.seconds(5),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
      },
    });

    this.alb = new ApplicationLoadBalancer(this, "BackendAlb", {
      vpc: this.vpc,
      internetFacing: true,
      securityGroup: this.albSg,
      loadBalancerName: `${this.project}-${this.envName}-alb`,
    });

    const listener = new ApplicationListener(this, "BackendListener", {
      loadBalancer: this.alb,
      port: 80,
      protocol: ApplicationProtocol.HTTP,
      open: false,
      defaultAction: ListenerAction.forward([this.targetGroup]),
    });

    this.cluster = new Cluster(this, "EcsCluster", {
      vpc: this.vpc,
      clusterName: `${this.project}-${this.envName}`,
      containerInsights: true,
    });

    this.taskDefinition = new FargateTaskDefinition(
      this,
      "BackendTaskDefinition",
      {
        cpu: this.taskCpu,
        memoryLimitMiB: this.taskMemory,
        executionRole: this.ecsServiceRole,
        taskRole: this.ecsTaskRole,
      }
    );

    new ContainerDefinition(this, "BackendContainer", {
      taskDefinition: this.taskDefinition,
      containerName: "backend",
      image: ContainerImage.fromRegistry(
        `${this.repository.repositoryUri}:${this.ecrImageTag}`
      ),
      portMappings: [{ containerPort: this.containerPort, protocol: Protocol.TCP }],
      environment: {
        PORT: String(this.containerPort),
        CORS_ORIGIN: this.corsOrigin,
      },
      secrets: {
        DATABASE_URL: EcsSecret.fromSecretsManager(this.secret),
      },
      logging: LogDriver.awsLogs({
        streamPrefix: "backend",
        logGroup: new LogGroup(this, "BackendLogs", {
          logGroupName: `/ecs/${this.project}`,
          retention: RetentionDays.ONE_MONTH,
          removalPolicy: RemovalPolicy.DESTROY,
        }),
      }),
      healthCheck: {
        command: [
          "CMD-SHELL",
          `wget -qO- http://localhost:${this.containerPort}/health || exit 1`,
        ],
        interval: Duration.seconds(10),
        timeout: Duration.seconds(5),
        retries: 3,
        startPeriod: Duration.seconds(30),
      },
    });

    this.service = new FargateService(this, "BackendService", {
      cluster: this.cluster,
      taskDefinition: this.taskDefinition,
      desiredCount: this.taskCount,
      assignPublicIp: true,
      vpcSubnets: { subnetType: SubnetType.PUBLIC },
      securityGroups: [this.ecsSg],
    });
    this.targetGroup.addTarget(
      this.service.loadBalancerTarget({
        containerName: "backend",
        containerPort: this.containerPort,
      })
    );
    this.service.node.addDependency(listener);

    new CfnOutput(this, "EcrRepositoryUrl", {
      value: this.repository.repositoryUri,
    });
    new CfnOutput(this, "DatabaseSecretArn", {
      value: this.secret.secretArn,
      exportName: `${this.project}-${this.envName}-database-secret-arn`,
    });
    new CfnOutput(this, "VpcId", {
      value: this.vpc.vpcId,
    });
    new CfnOutput(this, "PublicSubnetIds", {
      value: this.vpc.publicSubnets.map((s) => s.subnetId).join(","),
    });
  }
}
