import * as cdk from "aws-cdk-lib";
import { aws_elasticache as ElastiCache } from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import { Construct } from "constructs";

interface ElasticacheStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
}

export class ElasticacheStack extends cdk.Stack {
  public readonly cache: cdk.aws_elasticache.CfnServerlessCache;
  public readonly cacheSecurityGroup: ec2.SecurityGroup;

  constructor(scope: Construct, id: string, props: ElasticacheStackProps) {
    super(scope, id, props);

    const subnetIds = [];
    for (const subnet of props.vpc.privateSubnets) {
      console.log("createElastiCache subnet ID: ", subnet.subnetId);
      subnetIds.push(subnet.subnetId);
    }

    new ElastiCache.CfnSubnetGroup(this, "CacheSubnetGroup", {
      cacheSubnetGroupName: "AgentCacheSubnetGroup",
      subnetIds: subnetIds,
      description: "ElastiCache Subnet Group",
    });

    const cacheSecurityGroup = new ec2.SecurityGroup(
      this,
      "AgentCacheSecurityGroup",
      {
        vpc: props.vpc,
        allowAllOutbound: true,
        description: "Agent ElastiCache Security Group",
        securityGroupName: "AgentCacheSecurityGroup",
      }
    );
    this.cacheSecurityGroup = cacheSecurityGroup;

    const cache = new ElastiCache.CfnServerlessCache(this, "ServerlessCache", {
      engine: "redis",
      serverlessCacheName: "agentcache",
      securityGroupIds: [cacheSecurityGroup.securityGroupId],
      subnetIds: subnetIds,
    });
    this.cache = cache;
  }
}
