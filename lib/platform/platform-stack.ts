import * as cdk from "aws-cdk-lib";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as ecs from "aws-cdk-lib/aws-ecs";
import * as elbv2 from "aws-cdk-lib/aws-elasticloadbalancingv2";
import * as iam from "aws-cdk-lib/aws-iam";
import * as rds from "aws-cdk-lib/aws-rds";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import * as ssm from "aws-cdk-lib/aws-ssm";
import { ISecret } from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";

interface PlatformStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
  ecsCluster: ecs.Cluster;
  cache: cdk.aws_elasticache.CfnServerlessCache;
  cacheSecurityGroup: ec2.SecurityGroup;
  alb: elbv2.ApplicationLoadBalancer;
  targetGroup: elbv2.ApplicationTargetGroup;
  domain: string;
  userPool: cognito.UserPool;
  userPoolClient: cognito.UserPoolClient;
  userPoolDomain: cognito.UserPoolDomain;
  userPoolClientSecret: secretsmanager.Secret;
  database: rds.DatabaseInstance;
  databaseSecurityGroup: ec2.SecurityGroup;
  databaseResourceId: string;
  baseAgentRuntimeArn: string;
  cloudfrontUrl: string;
}

export class PlatformStack extends cdk.Stack {
  public readonly agentAlb: elbv2.ApplicationLoadBalancer;

  constructor(scope: Construct, id: string, props: PlatformStackProps) {
    super(scope, id, props);

    const elbv2Alb = props.alb;

    // Reference existing ECR repository
    const platformRepo = ecr.Repository.fromRepositoryName(
      this,
      "PlatformRepo",
      "aws-research-platform"
    );

    const ecsFargateTaskDefinitionDash = new ecs.FargateTaskDefinition(
      this,
      "ecsTaskDefinitionDash",
      {
        memoryLimitMiB: 1024,
        runtimePlatform: { cpuArchitecture: ecs.CpuArchitecture.ARM64 },
      }
    );

    // Add Bedrock access policy to task role
    ecsFargateTaskDefinitionDash.taskRole.addToPrincipalPolicy(
      new iam.PolicyStatement({
        sid: "BedrockModelInvocation",
        effect: iam.Effect.ALLOW,
        actions: [
          "bedrock:InvokeModel",
          "bedrock:InvokeModelWithResponseStream",
        ],
        resources: [
          "arn:aws:bedrock:*::foundation-model/*",
          `arn:aws:bedrock:${this.region}:${this.account}:*`,
        ],
      })
    );

    // Add Bedrock AgentCore full access managed policy
    ecsFargateTaskDefinitionDash.taskRole.addManagedPolicy(
      iam.ManagedPolicy.fromAwsManagedPolicyName("BedrockAgentCoreFullAccess")
    );

    // Add RDS IAM authentication policy
    ecsFargateTaskDefinitionDash.taskRole.addToPrincipalPolicy(
      new iam.PolicyStatement({
        sid: "RDSIAMAuth",
        effect: iam.Effect.ALLOW,
        actions: ["rds-db:connect"],
        resources: [
          `arn:aws:rds-db:${this.region}:${this.account}:dbuser:${props.databaseResourceId}/iam_user`,
        ],
      })
    );

    const authRedirectUriParam = ssm.StringParameter.fromStringParameterName(
      this,
      "AuthRedirectUriParam",
      "/ai-research-platform/authRedirectUri"
    );

    const cloudfrontUrlParam = ssm.StringParameter.fromStringParameterName(
      this,
      "CloudfrontUrlParam",
      "/ai-research-platform/cloudfrontUrl"
    );

    const ecsContainerDash = ecsFargateTaskDefinitionDash.addContainer(
      "ecsContainerDash",
      {
        containerName: "platform",
        image: ecs.ContainerImage.fromEcrRepository(platformRepo, "latest"),
        logging: new ecs.AwsLogDriver({
          streamPrefix: "platform",
        }),
        memoryLimitMiB: 1024,
        environment: {
          AUTH_ISSUER_URL: `https://cognito-idp.${this.region}.amazonaws.com/${props.userPool.userPoolId}`,
          AUTH_CLIENT_ID: props.userPoolClient.userPoolClientId,
          DB_SCHEMA: "platformdb",
          NODE_ENV: "production",
          REDIS_URL: `${props.cache.attrEndpointAddress}`,
          BASE_AGENT_ARN: props.baseAgentRuntimeArn,
        },
        secrets: {
          // Place these as "secrets" in the task definition so that when the
          // service restarts, it will fetch the *latest* values (updated after
          // the cloudfront distribution is created).
          AUTH_REDIRECT_URI: ecs.Secret.fromSsmParameter(authRedirectUriParam),
          PLATFORM_BASE_URL: ecs.Secret.fromSsmParameter(cloudfrontUrlParam),

          AUTH_CLIENT_SECRET: ecs.Secret.fromSecretsManager(
            props.userPoolClientSecret
          ),
          DB_HOST: ecs.Secret.fromSecretsManager(
            props.database.secret as ISecret,
            "host"
          ),
          DB_USER: ecs.Secret.fromSecretsManager(
            props.database.secret as ISecret,
            "username"
          ),
          DB_PASSWORD: ecs.Secret.fromSecretsManager(
            props.database.secret as ISecret,
            "password"
          ),
          DB_NAME: ecs.Secret.fromSecretsManager(
            props.database.secret as ISecret,
            "dbname"
          ),
          DB_PORT: ecs.Secret.fromSecretsManager(
            props.database.secret as ISecret,
            "port"
          ),
        },
      }
    );

    ecsContainerDash.addPortMappings({
      containerPort: 3000,
    });

    const ec2SecurityGroupEcsServiceDash = new ec2.SecurityGroup(
      this,
      "ec2SecurityGroupEcsServiceDash",
      {
        vpc: props.vpc,
        allowAllOutbound: true,
        description:
          "Security group for Agent Platform Frontend ECS service",
      }
    );

    const dbSecurityGroup = ec2.SecurityGroup.fromSecurityGroupId(
      this,
      "DatabaseSecurityGroup",
      props.databaseSecurityGroup.securityGroupId
    );

    dbSecurityGroup.addIngressRule(
      ec2SecurityGroupEcsServiceDash,
      ec2.Port.tcp(5432),
      "Allow API service to connect to database"
    );

    const cacheSecurityGroup = ec2.SecurityGroup.fromSecurityGroupId(
      this,
      "CacheSecurityGroup",
      props.cacheSecurityGroup.securityGroupId
    );

    cacheSecurityGroup.addIngressRule(
      ec2SecurityGroupEcsServiceDash,
      ec2.Port.tcp(6379),
      "Allow API service to connect to cache"
    );

    ec2SecurityGroupEcsServiceDash.connections.allowFrom(
      elbv2Alb,
      ec2.Port.tcp(3000),
      "alb to ecs service"
    );

    const ecsServiceDash = new ecs.FargateService(this, "ecsServiceDash", {
      assignPublicIp: false,
      cluster: props.ecsCluster,
      desiredCount: 1,
      securityGroups: [ec2SecurityGroupEcsServiceDash],
      taskDefinition: ecsFargateTaskDefinitionDash,
    });

    ecsServiceDash.attachToApplicationTargetGroup(props.targetGroup);

    // Export values for pipeline UpdatePlatform wave
    new cdk.CfnOutput(this, "PlatformRepoUri", {
      value: platformRepo.repositoryUri,
      exportName: "PlatformEcrRepoUri",
    });

    new cdk.CfnOutput(this, "PlatformServiceName", {
      value: ecsServiceDash.serviceName,
      exportName: "PlatformServiceName",
    });
  }
}
