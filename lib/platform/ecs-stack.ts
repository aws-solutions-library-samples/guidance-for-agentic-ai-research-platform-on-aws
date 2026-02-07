import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecs from "aws-cdk-lib/aws-ecs";
import { Construct } from "constructs";

interface ECSStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
}

export class ECSStack extends cdk.Stack {
  public readonly ecsCluster: ecs.Cluster;

  constructor(scope: Construct, id: string, props: ECSStackProps) {
    super(scope, id, props);

    const ecsCluster = new ecs.Cluster(this, "ECSCluster", {
      vpc: props.vpc,
      containerInsightsV2: ecs.ContainerInsights.ENHANCED,
    });

    this.ecsCluster = ecsCluster;

    new cdk.CfnOutput(this, "ClusterName", {
      value: ecsCluster.clusterName,
      exportName: "EcsClusterName",
    });
  }
}
