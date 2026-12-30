import { Stack, StackProps, CfnOutput } from 'aws-cdk-lib';
import { Vpc, SubnetType, IpAddresses, SecurityGroup, Peer, Port } from 'aws-cdk-lib/aws-ec2';
import { Construct } from 'constructs';

export class TaskboardStack extends Stack {
  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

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
  }
}
