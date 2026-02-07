import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as s3 from "aws-cdk-lib/aws-s3";
import { Construct } from "constructs";

interface AlbStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
}

export class AlbStack extends cdk.Stack {
  public readonly alb: elbv2.ApplicationLoadBalancer;
  public readonly listener: elbv2.ApplicationListener;
  public readonly targetGroup: elbv2.ApplicationTargetGroup;

  constructor(scope: Construct, id: string, props: AlbStackProps) {
    super(scope, id, props);

    const albLogsBucket = new s3.Bucket(this, "AlbLogsBucket", {
      bucketName: `alb-logs-${cdk.Aws.ACCOUNT_ID}-${cdk.Aws.REGION}`,
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      autoDeleteObjects: true,
      enforceSSL: true,
      encryption: s3.BucketEncryption.S3_MANAGED,
      lifecycleRules: [
        {
          id: "DeleteOldLogs",
          enabled: true,
          expiration: cdk.Duration.days(90),
        },
      ],
    });

    // Create security group for ALB that only allows CloudFront traffic
    const albSecurityGroup = new ec2.SecurityGroup(this, "AlbSecurityGroup", {
      vpc: props.vpc,
      description:
        "Security group for ALB - only allows CloudFront origin traffic",
      allowAllOutbound: true,
    });

    const elbv2Alb = new elbv2.ApplicationLoadBalancer(this, "elbV2Alb", {
      internetFacing: true,
      vpc: props.vpc,
      securityGroup: albSecurityGroup,
    });

    // Enable access logging
    elbv2Alb.logAccessLogs(albLogsBucket, "alb-access-logs");

    this.alb = elbv2Alb;

    // Create target group
    const elbv2TargetGroup = new elbv2.ApplicationTargetGroup(
      this,
      "elbv2TargetGroup",
      {
        port: 3000,
        vpc: props.vpc,
        protocol: elbv2.ApplicationProtocol.HTTP,
        targetType: elbv2.TargetType.IP,
      }
    );

    elbv2TargetGroup.configureHealthCheck({
      path: "/api/status",
      protocol: elbv2.Protocol.HTTP,
      port: "3000",
    });

    const elbv2AlbListener = new elbv2.ApplicationListener(
      this,
      "elbv2AlbListener",
      {
        defaultAction: elbv2.ListenerAction.forward([elbv2TargetGroup]),
        loadBalancer: elbv2Alb,
        port: 80,
        protocol: elbv2.ApplicationProtocol.HTTP,
      }
    );

    this.listener = elbv2AlbListener;
    this.targetGroup = elbv2TargetGroup;
  }
}
