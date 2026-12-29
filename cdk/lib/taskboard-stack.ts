import { Stack, StackProps, Tags, Duration, CfnOutput } from 'aws-cdk-lib';
import { Construct } from 'constructs';
import {
  Vpc,
  SubnetType,
  NatProvider,
  IpAddresses,
  SecurityGroup,
  Peer,
  Port,
  GatewayVpcEndpoint,
  GatewayVpcEndpointAwsService,
  InterfaceVpcEndpoint,
  InterfaceVpcEndpointAwsService,
} from 'aws-cdk-lib/aws-ec2';

import { Cluster, FargateTaskDefinition, ContainerDefinition, ContainerImage, Protocol, Secret as EcsSecret } from 'aws-cdk-lib/aws-ecs';
import { ApplicationLoadBalancedFargateService } from 'aws-cdk-lib/aws-ecs-patterns';
import { Secret } from 'aws-cdk-lib/aws-secretsmanager';
import { Repository } from 'aws-cdk-lib/aws-ecr';
import { ApplicationProtocol, Protocol as ElbProtocol } from 'aws-cdk-lib/aws-elasticloadbalancingv2';

export interface TaskboardStackProps extends StackProps {
  /** Container image for the backend service */
  backendImage?: string;
}

export class TaskboardStack extends Stack {
  constructor(scope: Construct, id: string, props?: TaskboardStackProps) {
    super(scope, id, props);

    const backendImage = props?.backendImage ?? 'ghcr.io/owner/taskboard-backend:latest';

    // VPC — networking foundation (public/private subnets, NAT gateways)
    // Matches terraform/main.tf: CIDR 10.0.0.0/16, 2 public + 2 private /24 subnets
    const vpc = new Vpc(this, 'TaskboardVpc', {
      ipAddresses: IpAddresses.cidr('10.0.0.0/16'),
      enableDnsSupport: true,
      enableDnsHostnames: true,
      natGatewayProvider: NatProvider.gateway(),
      natGateways: 1,
      subnetConfiguration: [
        {
          cidrMask: 24,
          name: 'Public1',
          subnetType: SubnetType.PUBLIC,
        },
        {
          cidrMask: 24,
          name: 'Public2',
          subnetType: SubnetType.PUBLIC,
        },
        {
          cidrMask: 24,
          name: 'Private1',
          subnetType: SubnetType.PRIVATE_WITH_EGRESS,
        },
        {
          cidrMask: 24,
          name: 'Private2',
          subnetType: SubnetType.PRIVATE_WITH_EGRESS,
        },
      ],
    });

    // Name tags matching the Terraform naming pattern taskboard-<resource-type>
    Tags.of(vpc).add('Name', 'taskboard-vpc');

    // Override subnet names (added after the VPC-level tag so they win)
    vpc.publicSubnets.forEach((subnet) => {
      Tags.of(subnet).add('Name', 'taskboard-public-subnet');
    });
    vpc.privateSubnets.forEach((subnet) => {
      Tags.of(subnet).add('Name', 'taskboard-private-subnet');
    });

    // Tag the internet gateway and NAT gateway(s) specifically
    const igw = vpc.node.tryFindChild('IGW');
    if (igw) {
      Tags.of(igw).add('Name', 'taskboard-igw');
    }
    vpc.publicSubnets.forEach((subnet, i) => {
      const nat = subnet.node.tryFindChild('NATGateway');
      if (nat) {
        Tags.of(nat).add('Name', `taskboard-nat-gateway-${i + 1}`);
      }
    });

    // Security groups — ALB, backend, NAT (matches terraform/main.tf)
    const albSg = new SecurityGroup(this, 'AlbSecurityGroup', {
      vpc,
      description: 'ALB security group - allow HTTP from anywhere',
      allowAllOutbound: true,
    });
    albSg.addIngressRule(Peer.ipv4('0.0.0.0/0'), Port.tcp(80), 'Allow HTTP from anywhere');
    Tags.of(albSg).add('Name', 'taskboard-alb-sg');

    const backendSg = new SecurityGroup(this, 'BackendSecurityGroup', {
      vpc,
      description: 'Backend security group - allow traffic from ALB only',
      allowAllOutbound: true,
    });
    backendSg.addIngressRule(Peer.securityGroupId(albSg.securityGroupId), Port.tcp(4000), 'Allow backend traffic from ALB');
    Tags.of(backendSg).add('Name', 'taskboard-backend-sg');

    const natSg = new SecurityGroup(this, 'NatSecurityGroup', {
      vpc,
      description: 'NAT security group - allow all traffic from within the VPC',
      allowAllOutbound: true,
    });
    natSg.addIngressRule(Peer.ipv4('10.0.0.0/16'), Port.allTcp(), 'Allow all TCP from VPC CIDR');
    Tags.of(natSg).add('Name', 'taskboard-nat-sg');

    // VPC endpoints — mirror the 18 VPC endpoints in terraform/main.tf
    // (2 Gateway endpoints: S3, DynamoDB; 16 Interface endpoints in private subnets)

    // Gateway endpoints (free, route-table based)
    const s3Endpoint = new GatewayVpcEndpoint(this, 'S3GatewayEndpoint', {
      vpc,
      service: GatewayVpcEndpointAwsService.S3,
      subnets: [{ subnets: vpc.privateSubnets }],
    });
    Tags.of(s3Endpoint).add('Name', 'taskboard-s3-ep');

    const dynamoDbEndpoint = new GatewayVpcEndpoint(this, 'DynamoDbGatewayEndpoint', {
      vpc,
      service: GatewayVpcEndpointAwsService.DYNAMODB,
      subnets: [{ subnets: vpc.privateSubnets }],
    });
    Tags.of(dynamoDbEndpoint).add('Name', 'taskboard-dynamodb-ep');

    // Interface endpoints — all in private subnets, backend SG, private DNS enabled
    const interfaceEndpoints: Array<{ id: string; service: InterfaceVpcEndpointAwsService; name: string }> = [
      { id: 'SecretsManagerEndpoint', service: InterfaceVpcEndpointAwsService.SECRETS_MANAGER, name: 'taskboard-secretsmanager-ep' },
      { id: 'EcrApiEndpoint', service: InterfaceVpcEndpointAwsService.ECR, name: 'taskboard-ecr-api-ep' },
      { id: 'EcrDockerEndpoint', service: InterfaceVpcEndpointAwsService.ECR_DOCKER, name: 'taskboard-ecr-docker-ep' },
      { id: 'EcsEndpoint', service: InterfaceVpcEndpointAwsService.ECS, name: 'taskboard-ecs-ep' },
      { id: 'EcsAgentEndpoint', service: InterfaceVpcEndpointAwsService.ECS_AGENT, name: 'taskboard-ecs-agent-ep' },
      { id: 'EcsTelemetryEndpoint', service: InterfaceVpcEndpointAwsService.ECS_TELEMETRY, name: 'taskboard-ecs-telemetry-ep' },
      { id: 'SsmEndpoint', service: InterfaceVpcEndpointAwsService.SSM, name: 'taskboard-ssm-ep' },
      { id: 'SsmMessagesEndpoint', service: InterfaceVpcEndpointAwsService.SSM_MESSAGES, name: 'taskboard-ssm-messages-ep' },
      { id: 'Ec2Endpoint', service: InterfaceVpcEndpointAwsService.EC2, name: 'taskboard-ec2-ep' },
      { id: 'CloudWatchLogsEndpoint', service: InterfaceVpcEndpointAwsService.CLOUDWATCH_LOGS, name: 'taskboard-logs-ep' },
      { id: 'StsEndpoint', service: InterfaceVpcEndpointAwsService.STS, name: 'taskboard-sts-ep' },
      { id: 'KmsEndpoint', service: InterfaceVpcEndpointAwsService.KMS, name: 'taskboard-kms-ep' },
      { id: 'CloudWatchMonitoringEndpoint', service: InterfaceVpcEndpointAwsService.CLOUDWATCH_MONITORING, name: 'taskboard-cloudwatch-ep' },
      { id: 'SqsEndpoint', service: InterfaceVpcEndpointAwsService.SQS, name: 'taskboard-sqs-ep' },
      { id: 'SnsEndpoint', service: InterfaceVpcEndpointAwsService.SNS, name: 'taskboard-sns-ep' },
      { id: 'LambdaEndpoint', service: InterfaceVpcEndpointAwsService.LAMBDA, name: 'taskboard-lambda-ep' },
    ];

    for (const ep of interfaceEndpoints) {
      const endpoint = new InterfaceVpcEndpoint(this, ep.id, {
        vpc,
        service: ep.service,
        subnets: { subnets: vpc.privateSubnets },
        securityGroups: [backendSg],
        privateDnsEnabled: true,
      });
      Tags.of(endpoint).add('Name', ep.name);
    }

    // Reference the EXISTING secret by name (no random value generated).
    // Store the real PostgreSQL connection string in it, e.g.:
    //   aws secretsmanager put-secret-value --secret-id taskboard-database-url \
    //     --secret-string "postgresql://user:password@host:5432/dbname"
    const dbSecret = Secret.fromSecretNameV2(this, 'DbSecret', 'taskboard-database-url');

    // ECR repository for the backend container image (before the task definition)
    const repo = new Repository(this, 'BackendRepo', {
      repositoryName: 'taskboard-backend',
      imageScanOnPush: true,
    });
    Tags.of(repo).add('Name', 'taskboard-backend');

    // ECS — Fargate cluster
    const cluster = new Cluster(this, 'TaskboardCluster', {
      vpc,
      clusterName: 'taskboard-cluster',
    });
    Tags.of(cluster).add('Name', 'taskboard-cluster');

    // Fargate task definition
    const backendTaskDef = new FargateTaskDefinition(this, 'BackendTaskDef', {
      cpu: 256,
      memoryLimitMiB: 512,
      family: 'taskboard-backend',
    });
    Tags.of(backendTaskDef).add('Name', 'taskboard-taskdef');

    // Backend container — port 4000, DATABASE_URL from Secrets Manager
    const backendContainer = backendTaskDef.addContainer('BackendContainer', {
      image: ContainerImage.fromRegistry(backendImage),
      portMappings: [{ containerPort: 4000, protocol: Protocol.TCP }],
      environment: { PORT: '4000' },
      secrets: {
        DATABASE_URL: EcsSecret.fromSecretsManager(dbSecret),      },
    });

    // Explicitly grant the ECS task execution role read access to the secret
    // (pulls DATABASE_URL at container start; complements the container `secrets` mapping)
    dbSecret.grantRead(backendTaskDef.executionRole!);
    Tags.of(backendContainer).add('Name', 'taskboard-backend-container');

    // ALB + Fargate service — listener on 80, target group on container port 4000
    const backendService = new ApplicationLoadBalancedFargateService(this, 'BackendService', {
      cluster,
      taskDefinition: backendTaskDef,
      desiredCount: 1,
      listenerPort: 80,
      publicLoadBalancer: true,
      securityGroups: [backendSg],
      targetProtocol: ApplicationProtocol.HTTP,
      healthCheck: {
        command: ['CMD-SHELL', 'curl -f http://localhost:4000/ || exit 1'],
        interval: Duration.seconds(30),
        timeout: Duration.seconds(5),
        retries: 3,
      },
    });
    Tags.of(backendService.loadBalancer).add('Name', 'taskboard-alb');
    Tags.of(backendService.targetGroup).add('Name', 'taskboard-target-group');
    Tags.of(backendService.service).add('Name', 'taskboard-service');

    // Export the ALB DNS name
    new CfnOutput(this, 'AlbDnsName', {
      value: backendService.loadBalancer.loadBalancerDnsName,
      description: 'Public DNS name of the taskboard ALB',
    });

    // Export the ECR repository URI
    new CfnOutput(this, 'BackendRepoUri', {
      value: repo.repositoryUri,
      description: 'URI of the taskboard backend ECR repository',
    });
  }
}
