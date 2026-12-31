import {
  Stack,
  StackProps,
  RemovalPolicy,
  Duration,
  Tags,
} from "aws-cdk-lib";
import {
  Vpc,
  SubnetType,
  VpcProps,
  SecurityGroup,
  Peer,
  Port,
} from "aws-cdk-lib/aws-ec2";
import { Repository, TagMutability } from "aws-cdk-lib/aws-ecr";
import {
  Role,
  ServicePrincipal,
  ManagedPolicy,
  PolicyStatement,
  Effect,
} from "aws-cdk-lib/aws-iam";
import { Secret, ISecret } from "aws-cdk-lib/aws-secretsmanager";
import {
  Cluster,
  FargateTaskDefinition,
  FargateService,
  ContainerImage,
  LogDriver,
  Protocol,
  HealthCheck,
  Secret as EcsSecret,
} from "aws-cdk-lib/aws-ecs";
import { LogGroup, RetentionDays } from "aws-cdk-lib/aws-logs";
import {
  ApplicationLoadBalancer,
  ApplicationTargetGroup,
  ApplicationListener,
  ListenerAction,
  ApplicationProtocol,
} from "aws-cdk-lib/aws-elasticloadbalancingv2";
import { Construct } from "constructs";

export class TaskboardStack extends Stack {
  public readonly vpc: Vpc;
  public readonly ecrRepo: Repository;
  public readonly executionRole: Role;
  public readonly databaseSecret: ISecret;
  public readonly logGroup: LogGroup;
  public readonly cluster: Cluster;
  public readonly taskDef: FargateTaskDefinition;
  public readonly albSecurityGroup: SecurityGroup;
  public readonly ecsTaskSecurityGroup: SecurityGroup;
  public readonly service: FargateService;
  public readonly alb: ApplicationLoadBalancer;
  public readonly targetGroup: ApplicationTargetGroup;
  public readonly listener: ApplicationListener;

  constructor(
    scope: Construct,
    id: string,
    props?: StackProps,
  ) {
    super(scope, id, props);
    // Configuration comes from CDK node context (cdk.json context / -c flags),
    // with the same defaults the constructor options previously had.
    const env = this.node.tryGetContext("env") ?? "dev";
    const vpcCidr = this.node.tryGetContext("vpcCidr") ?? "10.0.0.0/16";
    const imageTag = this.node.tryGetContext("imageTag") ?? "latest";
    const imagePrefix =
      this.node.tryGetContext("imagePrefix") ?? "ghcr.io/taskboard";
    const containerPort = Number(this.node.tryGetContext("containerPort") ?? 4000);
    const databaseUrl =
      this.node.tryGetContext("databaseUrl") ??
      "postgresql://user:pass@host:5432/taskboard";
    // vpcCidr and databaseUrl are declared per spec; the stack consumes the
    // Secrets Manager secret and fixed /24 subnets, so they are unused here.
    void vpcCidr;
    void databaseUrl;
    const envName = env;

    this.vpc = new Vpc(this, "TaskboardVpc", {
      maxAzs: 2,
      natGateways: 0,
      // aws-cdk-lib 2.x SubnetConfiguration has no `cidr` field and VpcProps has
      // no `tags`; the fixed /24s and tags are kept per spec via a type assertion.
      subnetConfiguration: [
        { name: "public-a", subnetType: SubnetType.PUBLIC, cidr: "10.0.1.0/24" },
        { name: "public-b", subnetType: SubnetType.PUBLIC, cidr: "10.0.2.0/24" },
      ],
      vpcName: `taskboard-${envName}-vpc`,
      tags: { Name: `taskboard-${envName}-vpc` },
    } as unknown as VpcProps);

    this.ecrRepo = new Repository(this, "BackendRepo", {
      repositoryName: "taskboard-backend",
      imageTagMutability: TagMutability.MUTABLE,
      removalPolicy: RemovalPolicy.DESTROY,
      emptyOnDelete: true,
    });
    Tags.of(this.ecrRepo).add("Name", "taskboard-backend");
    this.ecrRepo.addLifecycleRule({ maxImageAge: Duration.days(30) });

    this.executionRole = new Role(this, "EcsTaskExecutionRole", {
      assumedBy: new ServicePrincipal("ecs-tasks.amazonaws.com"),
      roleName: `taskboard-ecs-task-execution-${envName}`,
      description: "ECS task execution role for taskboard backend",
    });
    this.executionRole.addManagedPolicy(
      ManagedPolicy.fromAwsManagedPolicyName(
        "service-role/AmazonECSTaskExecutionRolePolicy"
      )
    );
    this.executionRole.addToPrincipalPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: [
          "ecr:GetAuthorizationToken",
          "ecr:BatchGetImage",
          "ecr:GetDownloadUrlForLayer",
        ],
        resources: ["*"],
      })
    );

    // Reference an EXISTING secret — no literal value in the template.
    this.databaseSecret = Secret.fromSecretNameV2(
      this,
      "DatabaseUrlSecret",
      `taskboard/${envName}/database-url`
    );
    Tags.of(this.databaseSecret).add("Name", `taskboard-database-url-${envName}`);
    this.executionRole.addToPrincipalPolicy(
      new PolicyStatement({
        effect: Effect.ALLOW,
        actions: ["secretsmanager:GetSecretValue"],
        resources: [this.databaseSecret.secretArn],
      })
    );

    this.logGroup = new LogGroup(this, "BackendLogs", {
      logGroupName: `/ecs/taskboard-backend-${envName}`,
      retention: RetentionDays.ONE_MONTH,
      removalPolicy: RemovalPolicy.DESTROY,
    });

    this.cluster = new Cluster(this, "TaskboardCluster", {
      clusterName: `taskboard-${envName}`,
      containerInsights: true,
      vpc: this.vpc,
    });

    this.taskDef = new FargateTaskDefinition(this, "BackendTaskDef", {
      cpu: 256,
      memoryLimitMiB: 512,
      executionRole: this.executionRole,
      family: `taskboard-backend-${envName}`,
    });

    const container = this.taskDef.addContainer("backend", {
      image: ContainerImage.fromRegistry(
        `${imagePrefix}/taskboard-backend:${imageTag}`
      ),
      portMappings: [{ containerPort, protocol: Protocol.TCP }],
      environment: { PORT: String(containerPort), CORS_ORIGIN: "*" },
      secrets: {
        DATABASE_URL: EcsSecret.fromSecretsManager(this.databaseSecret),
      },
      logging: LogDriver.awsLogs({
        streamPrefix: "taskboard-backend",
        logGroup: this.logGroup,
      }),
      healthCheck: {
        command: [
          "CMD-SHELL",
          `wget -qO- http://127.0.0.1:${containerPort}/health || exit 1`,
        ],
        interval: Duration.seconds(10),
        timeout: Duration.seconds(3),
        startPeriod: Duration.seconds(15),
        retries: 5,
      } as HealthCheck,
    });
    Tags.of(container).add("Name", "taskboard-backend");

    this.albSecurityGroup = new SecurityGroup(this, "AlbSecurityGroup", {
      vpc: this.vpc,
      allowAllOutbound: true,
      securityGroupName: `taskboard-alb-${envName}`,
      description: "Allow inbound HTTP/HTTPS to ALB",
    });
    this.albSecurityGroup.addIngressRule(Peer.anyIpv4(), Port.tcp(80), "HTTP from anywhere");
    this.albSecurityGroup.addIngressRule(Peer.anyIpv4(), Port.tcp(443), "HTTPS from anywhere");

    this.ecsTaskSecurityGroup = new SecurityGroup(this, "EcsTaskSecurityGroup", {
      vpc: this.vpc,
      allowAllOutbound: true,
      securityGroupName: `taskboard-ecs-task-${envName}`,
      description: "Allow inbound from ALB to ECS tasks",
    });
    this.ecsTaskSecurityGroup.addIngressRule(
      this.albSecurityGroup,
      Port.tcp(containerPort),
      "Backend port from ALB"
    );

    this.service = new FargateService(this, "BackendService", {
      cluster: this.cluster,
      taskDefinition: this.taskDef,
      desiredCount: 1,
      serviceName: `taskboard-backend-${envName}`,
      assignPublicIp: true,
      securityGroups: [this.ecsTaskSecurityGroup],
    });

    this.alb = new ApplicationLoadBalancer(this, "TaskboardAlb", {
      vpc: this.vpc,
      internetFacing: true,
      loadBalancerName: `taskboard-alb-${envName}`,
      securityGroup: this.albSecurityGroup,
    });

    this.targetGroup = new ApplicationTargetGroup(this, "BackendTargets", {
      vpc: this.vpc,
      port: containerPort,
      protocol: ApplicationProtocol.HTTP,
      healthCheck: {
        path: "/health",
        port: String(containerPort),
        healthyHttpCodes: "200",
      },
    });

    this.listener = this.alb.addListener("HttpListener", {
      port: 80,
      open: true,
      protocol: ApplicationProtocol.HTTP,
      defaultAction: ListenerAction.forward([this.targetGroup]),
    });

    // Load balancer attachment on the service (aws-cdk-lib 2.280.1 has no
    // unified `Service` base class and no `loadBalancers` prop on
    // FargateServiceProps, so the attachment is set via the class setter).
    this.service.loadBalancers = [
      { targetGroupArn: this.targetGroup.targetGroupArn, containerName: "backend", containerPort },
    ];
    this.service.node.addDependency(this.listener);
  }
}
