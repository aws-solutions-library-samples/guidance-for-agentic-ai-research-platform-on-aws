import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as logs from "aws-cdk-lib/aws-logs";
import { Construct } from "constructs";

export interface VPCStackProps extends cdk.StackProps {
  availabilityZones: string[];
}

export class VPCStack extends cdk.Stack {
  public readonly vpc: ec2.Vpc;

  constructor(scope: Construct, id: string, props: VPCStackProps) {
    super(scope, id, props);

    /**
     * Create a VPC for the agent poc that has public and private subnets
     * and a subnet for the agent and reactome deployments.
     * Room is left for future subnets and internet access is provided
     * for the private subnets via a NatGateway and an InternetGateway.
     */
    const vpc = new ec2.Vpc(this, "PlatformVPC", {
      vpcName: "ai-res-plat-vpc",
      // maxAzs: 2,
      natGateways: 1,
      createInternetGateway: true,
      availabilityZones: props.availabilityZones,

      subnetConfiguration: [
        {
          name: "public",
          subnetType: ec2.SubnetType.PUBLIC,
          cidrMask: 24
        },
        {
          name: "private",
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
          cidrMask: 24
        }
      ],      
    });

    this.vpc = vpc;

    const vpcFlowLogGroup = new logs.LogGroup(
      this,
      "PlatformVPCFlowLogGroup",
      {
        retention: logs.RetentionDays.ONE_WEEK,
        removalPolicy: cdk.RemovalPolicy.DESTROY,
      }
    );

    new ec2.FlowLog(this, "PlatformVPCFlowLog", {
      resourceType: ec2.FlowLogResourceType.fromVpc(vpc),
      destination: ec2.FlowLogDestination.toCloudWatchLogs(vpcFlowLogGroup),
      trafficType: ec2.FlowLogTrafficType.ALL,
    });
  }
}
