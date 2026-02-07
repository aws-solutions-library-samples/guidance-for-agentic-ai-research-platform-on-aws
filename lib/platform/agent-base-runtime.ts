import * as cdk from "aws-cdk-lib";
import * as bedrockagentcore from "aws-cdk-lib/aws-bedrockagentcore";
import * as bedrockagentcore_alpha from "@aws-cdk/aws-bedrock-agentcore-alpha";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecrAssets from "aws-cdk-lib/aws-ecr-assets";
import * as iam from "aws-cdk-lib/aws-iam";
import * as rds from "aws-cdk-lib/aws-rds";
import { Construct } from "constructs";

interface AgentBaseRuntimeProps extends cdk.StackProps {
  database: rds.DatabaseInstance;
  databaseSecurityGroup: ec2.SecurityGroup;
  databaseResourceId: string;
  knowledgeBaseId: string;
  vpc: ec2.Vpc;
}

export class AgentBaseRuntime extends cdk.Stack {
  public runtimeArn: string;

  constructor(scope: Construct, id: string, props: AgentBaseRuntimeProps) {
    super(scope, id, props);

    const region = cdk.Stack.of(this).region;
    const accountId = cdk.Stack.of(this).account;

    const agentImageAsset = new ecrAssets.DockerImageAsset(
      this,
      "BaseAgentImage",
      {
        directory: "./app/agents/base",
        platform: ecrAssets.Platform.LINUX_ARM64,
      }
    );

    const runtimeRole = new iam.Role(this, "BaseAgentRole", {
      assumedBy: new iam.ServicePrincipal("bedrock-agentcore.amazonaws.com"),
      description: "Runtime role with Base Agent",
      inlinePolicies: {
        AgentCorePolicy: new iam.PolicyDocument({
          statements: [
            new iam.PolicyStatement({
              sid: "BedrockModelInvocation",
              effect: iam.Effect.ALLOW,
              actions: [
                "bedrock:InvokeModel",
                "bedrock:InvokeModelWithResponseStream",
              ],
              resources: [
                "arn:aws:bedrock:*::foundation-model/*",
                `arn:aws:bedrock:${region}:${accountId}:*`,
              ],
            }),
            new iam.PolicyStatement({
              sid: "BedrockKnowledgeBaseRetrieval",
              effect: iam.Effect.ALLOW,
              actions: ["bedrock:Retrieve"],
              resources: [
                `arn:aws:bedrock:${region}:${accountId}:knowledge-base/*`,
              ],
            }),
            new iam.PolicyStatement({
              sid: "ECRImageAccess",
              effect: iam.Effect.ALLOW,
              actions: ["ecr:BatchGetImage", "ecr:GetDownloadUrlForLayer"],
              resources: [`arn:aws:ecr:${region}:${accountId}:repository/*`],
            }),
            new iam.PolicyStatement({
              sid: "ECRAuthToken",
              effect: iam.Effect.ALLOW,
              actions: ["ecr:GetAuthorizationToken"],
              resources: ["*"],
            }),
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ["logs:DescribeLogStreams", "logs:CreateLogGroup"],
              resources: [
                `arn:aws:logs:${region}:${accountId}:log-group:/aws/bedrock-agentcore/runtimes/*`,
              ],
            }),
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ["logs:DescribeLogGroups"],
              resources: [`arn:aws:logs:${region}:${accountId}:log-group:*`],
            }),
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ["logs:CreateLogStream", "logs:PutLogEvents"],
              resources: [
                `arn:aws:logs:${region}:${accountId}:log-group:/aws/bedrock-agentcore/runtimes/*:log-stream:*`,
              ],
            }),
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: [
                "xray:PutTraceSegments",
                "xray:PutTelemetryRecords",
                "xray:GetSamplingRules",
                "xray:GetSamplingTargets",
              ],
              resources: ["*"],
            }),
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ["cloudwatch:PutMetricData"],
              resources: ["*"],
              conditions: {
                StringEquals: {
                  "cloudwatch:namespace": "bedrock-agentcore",
                },
              },
            }),
            new iam.PolicyStatement({
              sid: "SecretsManagerAccess",
              effect: iam.Effect.ALLOW,
              actions: [
                "secretsmanager:GetSecretValue",
                "secretsmanager:DescribeSecret",
              ],
              resources: [
                `arn:aws:secretsmanager:${region}:${accountId}:secret:*`,
              ],
            }),
            new iam.PolicyStatement({
              effect: iam.Effect.ALLOW,
              actions: ["iam:CreateServiceLinkedRole"],
              resources: [
                "arn:aws:iam::*:role/aws-service-role/network.bedrock-agentcore.amazonaws.com/AWSServiceRoleForBedrockAgentCoreNetwork",
              ],
              conditions: {
                StringLike: {
                  "iam:AWSServiceName":
                    "network.bedrock-agentcore.amazonaws.com",
                },
              },
            }),
            new iam.PolicyStatement({
              sid: "CodeInterpreterAccess",
              effect: iam.Effect.ALLOW,
              actions: [
                "bedrock-agentcore:InvokeCodeInterpreter",
              ],
              resources: [
                `arn:aws:bedrock-agentcore:${region}:aws:code-interpreter/*`
              ],
            }),
            new iam.PolicyStatement({
              sid: "RDSIAMAuth",
              effect: iam.Effect.ALLOW,
              actions: ["rds-db:connect"],
              resources: [
                `arn:aws:rds-db:${region}:${accountId}:dbuser:${props.databaseResourceId}/iam_user`,
              ],
            }),
          ],
        }),
      },
    });

    const ec2SecurityGroupTestAgent = new ec2.SecurityGroup(
      this,
      "ec2SecurityGroupTestAgent",
      {
        vpc: props.vpc,
        allowAllOutbound: true,
        description: "Security group for AgentCore Test Agent",
      }
    );

    const dbSecurityGroup = ec2.SecurityGroup.fromSecurityGroupId(
      this,
      "DatabaseSecurityGroup",
      props.databaseSecurityGroup.securityGroupId
    );

    dbSecurityGroup.addIngressRule(
      ec2SecurityGroupTestAgent,
      ec2.Port.tcp(5432),
      "Allow API service to connect to database"
    );

    const runtime = new bedrockagentcore_alpha.Runtime(this, "BaseAgentRuntime", {
      runtimeName: "base_agent",
      agentRuntimeArtifact: bedrockagentcore_alpha.AgentRuntimeArtifact.fromAsset(
        "./app/agents/base",
        {
          platform: ecrAssets.Platform.LINUX_ARM64,
        }
      ),
      executionRole: runtimeRole,
      networkConfiguration: bedrockagentcore_alpha.RuntimeNetworkConfiguration.usingVpc(
        this,
        {
          vpc: props.vpc,
          vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
          securityGroups: [ec2SecurityGroupTestAgent],
        }
      ),
      environmentVariables: {
        DB_SCHEMA: "platformdb",
        DB_SECRET_NAME: props.database.secret?.secretName as string,
        KNOWLEDGE_BASE_ID: props.knowledgeBaseId,
      },
      description:
        "Base agent with customisable configuration set for RDS database, based on user preference.",
    });

    this.runtimeArn = runtime.agentRuntimeArn;
  }
}
