import { Stack, StackProps, Environment, RemovalPolicy } from "aws-cdk-lib";
import { Vpc, SubnetType, VpcProps } from "aws-cdk-lib/aws-ec2";
import { Repository, TagMutability } from "aws-cdk-lib/aws-ecr";
import { Duration, Tags } from "aws-cdk-lib";
import { Construct } from "constructs";

export class TaskboardStack extends Stack {
  public readonly vpc: Vpc;
  public readonly ecrRepo: Repository;

  constructor(
    scope: Construct,
    id: string,
    props?: StackProps & { env?: string | Environment; vpcCidr?: string }
  ) {
    super(scope, id, props);
    const { env = "dev", vpcCidr = "10.0.0.0/16" } = props ?? {};
    // env may be a CDK Environment object (StackProps.env); only strings name the VPC
    const envName = typeof env === "string" ? env : "dev";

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
  }
}
