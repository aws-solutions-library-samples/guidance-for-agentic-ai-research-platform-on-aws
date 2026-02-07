import * as cdk from "aws-cdk-lib";
import { ICertificate } from "aws-cdk-lib/aws-certificatemanager";
import {
  AllowedMethods,
  BehaviorOptions,
  CachePolicy,
  Distribution,
  DistributionProps,
  HttpVersion,
  IPublicKey,
  OriginProtocolPolicy,
  OriginRequestPolicy,
  SecurityPolicyProtocol,
  ViewerProtocolPolicy,
} from "aws-cdk-lib/aws-cloudfront";
import { LoadBalancerV2Origin } from "aws-cdk-lib/aws-cloudfront-origins";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as wafv2 from "aws-cdk-lib/aws-wafv2";
import { Construct } from "constructs";

interface CloudFrontProps extends cdk.StackProps {
  platformAlb: elbv2.ApplicationLoadBalancer;
  platformAlbPath: string;
  domainName?: string;
  certificate?: ICertificate;
}

export class CloudFrontStack extends cdk.Stack {
  public readonly publicKey: IPublicKey;
  public readonly distribution: Distribution;

  constructor(scope: Construct, id: string, props: CloudFrontProps) {
    super(scope, id, props);

    const cfnWebACL = new wafv2.CfnWebACL(this, "WebAcl", {
      defaultAction: {
        allow: {},
      },
      scope: "CLOUDFRONT",
      visibilityConfig: {
        cloudWatchMetricsEnabled: true,
        metricName: "MetricForWebACLCDK",
        sampledRequestsEnabled: true,
      },
      name: "AIPlatformAcl",
      rules: [
        {
          name: "CRSRule",
          priority: 0,
          statement: {
            managedRuleGroupStatement: {
              name: "AWSManagedRulesCommonRuleSet",
              vendorName: "AWS",
              ruleActionOverrides: [
                {
                  name: "SizeRestrictions_BODY",
                  actionToUse: {
                    count: {},
                  },
                },
              ],
            },
          },
          visibilityConfig: {
            cloudWatchMetricsEnabled: true,
            metricName: "MetricForWebACLCDK-CRS",
            sampledRequestsEnabled: true,
          },
          overrideAction: {
            none: {},
          },
        },
      ],
    });

    const albOrigin = new LoadBalancerV2Origin(props.platformAlb, {
      protocolPolicy: OriginProtocolPolicy.HTTP_ONLY,
      httpPort: 80,
      originPath: props.platformAlbPath,
      customHeaders: {
        "X-CloudFront-Origin": "true",
      },
      connectionAttempts: 3,
      connectionTimeout: cdk.Duration.seconds(10),
    });

    const defaultBehavior: BehaviorOptions = {
      origin: albOrigin,
      cachePolicy: CachePolicy.CACHING_DISABLED,
      originRequestPolicy: OriginRequestPolicy.ALL_VIEWER,
      viewerProtocolPolicy: ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
      allowedMethods: AllowedMethods.ALLOW_ALL,
      compress: false,
    };

    const distributionProps: DistributionProps = {
      comment: `Platform CloudFront Distribution`,
      enabled: true,
      defaultBehavior,
      additionalBehaviors: {},
      domainNames: props.domainName ? [props.domainName] : [],
      certificate: props.certificate ? props.certificate : undefined,
      httpVersion: HttpVersion.HTTP2_AND_3,
      minimumProtocolVersion: SecurityPolicyProtocol.TLS_V1_2_2021,
      webAclId: cfnWebACL.attrArn,
    };

    const distribution = new Distribution(
      this,
      "Distribution",
      distributionProps
    );

    const domainUrlOutput = new cdk.CfnOutput(
      this, "CloudFrontDomainNameOutput", {
        value: distribution.domainName,
        exportName: "CloudFrontDomainNameOutput"
      }
    )

    this.distribution = distribution;
  }
}
