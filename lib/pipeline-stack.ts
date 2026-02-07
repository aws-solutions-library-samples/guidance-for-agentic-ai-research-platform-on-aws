import * as cdk from "aws-cdk-lib";
import * as ecr from "aws-cdk-lib/aws-ecr";
import * as iam from "aws-cdk-lib/aws-iam";
import * as pipelines from "aws-cdk-lib/pipelines";
import { Construct } from "constructs";
import { AgentBaseRuntime } from "./platform/agent-base-runtime";
import { AgentGatewayStack } from "./platform/agent-gateway-stack";
import { AlbStack } from "./platform/alb-stack";
import { CloudFrontStack } from "./platform/cloudfront-stack";
import { CognitoStack } from "./platform/cognito-stack";
import { DatabaseStack } from "./platform/database-stack";
import { ECSStack } from "./platform/ecs-stack";
import { ElasticacheStack } from "./platform/elasticache-stack";
import { KnowledgeStoreStack } from "./platform/knowledge-store-stack";
import { PlatformStack } from "./platform/platform-stack";
import { S3RepoStack } from "./s3-repo-stack";
import { VPCStack } from "./vpc-stack";

// Shared constants for consistent naming across pipeline and stages
const APP_STAGE_ID = "AiResPlat";
const DATABASE_STACK_ID = "DatabaseStack";
const MIGRATION_FUNCTION_SUFFIX = "DbMigrationFunction";

export interface AppStageProperties extends cdk.StackProps {
  cognitoDomainPrefix: string;
  cloudfrontUrl: string;
  availabilityZones: string[];
}

class AppStage extends cdk.Stage {
  constructor(
    scope: Construct,
    id: string,
    props: AppStageProperties
  ) {
    super(scope, id, props);

    const vpc = new VPCStack(this, "VPCStack", {
      description: "VPCStack - VPC with public/private subnets, NAT Gateway, and flow logs for platform networking (SO9666)",
      availabilityZones: props.availabilityZones,
      env: {
        region: "us-east-1",
      },
    });

    const alb = new AlbStack(this, "ALBStack", {
      description: "ALBStack - Application Load Balancer with access logging for routing traffic to ECS services (SO9666)",
      vpc: vpc.vpc,
      env: {
        region: "us-east-1",
      },
    });

    const cloudfront = new CloudFrontStack(this, "CloudFrontStack", {
      description: "CloudFrontStack - CloudFront distribution with WAF protection for secure content delivery (SO9666)",
      platformAlb: alb.alb,
      platformAlbPath: "/",
      env: {
        region: "us-east-1",
      },
    });

    const cognito = new CognitoStack(this, "CognitoStack", {
      description: "CognitoStack - Cognito User Pool for authentication and OAuth2 authorization (SO9666)",
      route53domain: cloudfront.distribution.distributionDomainName,
      cognitoDomainPrefix: props.cognitoDomainPrefix,
      env: {
        region: "us-east-1",
      },
    });

    const database = new DatabaseStack(this, DATABASE_STACK_ID, {
      description: "DatabaseStack - RDS PostgreSQL database with IAM authentication and migration Lambda (SO9666)",
      vpc: vpc.vpc,
      env: {
        region: "us-east-1",
      },
    });

    const cache = new ElasticacheStack(this, "CacheStack", {
      description: "CacheStack - Serverless Redis cache for session management and application caching (SO9666)",
      vpc: vpc.vpc,
      env: {
        region: "us-east-1",
      },
    });

    const ecsCluster = new ECSStack(this, "ECSStack", {
      description: "ECSStack - ECS Fargate cluster with Container Insights for running platform services (SO9666)",
      vpc: vpc.vpc,
      env: {
        region: "us-east-1",
      },
    });

    const knowledgeBase = new KnowledgeStoreStack(this, "DataKnowledgeStore", {
      description: "DataKnowledgeStore - Bedrock Knowledge Base with S3 vector storage for RAG capabilities (SO9666)",
      env: {
        region: "us-east-1",
      },
    });

    const gatewayStack = new AgentGatewayStack(this, "AgentGatewayStack", {
      description: "AgentGatewayStack - AgentCore Gateway for routing and managing AI agent requests (SO9666)",
      env: {
        region: "us-east-1",
      },
    });

    const baseAgentRuntime = new AgentBaseRuntime(
      this,
      "AgentBaseRuntimeStack",
      {
        description: "AgentBaseRuntimeStack - Bedrock AgentCore runtime for base AI agent with database and knowledge base access (SO9666)",
        database: database.database,
        databaseSecurityGroup: database.databaseSecurityGroup,
        databaseResourceId: database.databaseResourceId,
        knowledgeBaseId: knowledgeBase.knowledgeBaseId,
        vpc: vpc.vpc,
        env: {
          region: "us-east-1",
        },
      }
    );

    baseAgentRuntime.addDependency(knowledgeBase);

    const platform = new PlatformStack(this, "AgentPlatformStack", {
      description: "AgentPlatformStack - Main platform services running on ECS Fargate with Bedrock and database integration (SO9666)",
      vpc: vpc.vpc,
      alb: alb.alb,
      cache: cache.cache,
      cacheSecurityGroup: cache.cacheSecurityGroup,
      ecsCluster: ecsCluster.ecsCluster,
      targetGroup: alb.targetGroup,
      domain: cloudfront.distribution.distributionDomainName,
      userPool: cognito.userPool,
      userPoolClient: cognito.userPoolClient,
      userPoolDomain: cognito.userPoolDomain,
      userPoolClientSecret: cognito.userPoolClientSecret,
      database: database.database,
      databaseSecurityGroup: database.databaseSecurityGroup,
      databaseResourceId: database.databaseResourceId,
      baseAgentRuntimeArn: baseAgentRuntime.runtimeArn,
      cloudfrontUrl: props.cloudfrontUrl,
      env: {
        region: "us-east-1",
      },
    });

    ecsCluster.addDependency(vpc);
    platform.addDependency(cloudfront);
    platform.addDependency(ecsCluster);
  }
}

export interface PipelineStackProperties extends cdk.StackProps {
  cognitoDomainPrefix: string;
  cloudfrontUrl: string;
  availabilityZones: string[];
}

export class PipelineStack extends cdk.Stack {
  constructor(
    scope: Construct,
    id: string,
    props: PipelineStackProperties
  ) {
    super(scope, id, props);

    const repository = new S3RepoStack(this, "RepositoryStack", {
      description: "RepositoryStack - S3 bucket for source code repository used by CodePipeline (SO9666)",
      env: {
        region: "us-east-1",
      },
    });

    // Create ECR repository at pipeline level (exists before any stages run)
    const platformRepo = new ecr.Repository(this, "PlatformRepo", {
      repositoryName: "aws-research-platform",
      removalPolicy: cdk.RemovalPolicy.DESTROY,
      emptyOnDelete: true,
      imageScanOnPush: true,
      imageTagMutability: ecr.TagMutability.MUTABLE,
    });

    const source = pipelines.CodePipelineSource.s3(
      repository.bucket,
      // "repo/refs/heads/main/repo.zip"
      "repo/refs/heads/guidance/repo.zip"
    );

    // Define CodeBuild role policies as a separate variable
    const codeBuildRolePolicy: iam.PolicyStatement[] = [
      new iam.PolicyStatement({
        actions: ["s3:GetObject", "s3:PutObject", "s3:ListBucket"],
        resources: [
          repository.bucket.bucketArn,
          `${repository.bucket.bucketArn}/*`,
        ],
      }),
      // Permission to read and write SSM parameters for deployment configuration
      new iam.PolicyStatement({
        actions: ["ssm:GetParameter", "ssm:GetParameters", "ssm:PutParameter"],
        resources: [
          `arn:aws:ssm:us-east-1:${this.account}:parameter/ai-research-platform/*`,
        ],
      }),
      // Permission to list CloudFormation exports for UpdateParameterStore step
      new iam.PolicyStatement({
        actions: ["cloudformation:ListExports"],
        resources: ["*"],
      }),
      // ECR authentication (required for docker login)
      new iam.PolicyStatement({
        actions: ["ecr:GetAuthorizationToken"],
        resources: ["*"],
      }),
      // ECR image push permissions for dedicated platform repo
      new iam.PolicyStatement({
        actions: [
          "ecr:BatchCheckLayerAvailability",
          "ecr:GetDownloadUrlForLayer",
          "ecr:BatchGetImage",
          "ecr:PutImage",
          "ecr:InitiateLayerUpload",
          "ecr:UploadLayerPart",
          "ecr:CompleteLayerUpload",
        ],
        resources: [
          `arn:aws:ecr:us-east-1:${this.account}:repository/aws-research-platform`,
        ],
      }),
      // ECR repo creation (for first deployment)
      new iam.PolicyStatement({
        actions: ["ecr:CreateRepository", "ecr:DescribeRepositories"],
        resources: ["*"],
      }),
      // ECS service update permissions
      new iam.PolicyStatement({
        actions: ["ecs:UpdateService", "ecs:DescribeServices"],
        resources: ["*"],
      }),
    ];

    const pipeline = new pipelines.CodePipeline(this, "Pipeline", {
      // Enable self-mutation (best practice from docs)
      selfMutation: true,

      // Synth stage
      synth: new pipelines.ShellStep("Synth", {
        input: source,
        commands: [
          "export COGNITO_DOMAIN_PREFIX=$(aws ssm get-parameter --name /ai-research-platform/cognitoDomainPrefix --query Parameter.Value --output text)",
          "export CLOUDFRONT_URL=$(aws ssm get-parameter --name /ai-research-platform/cloudfrontUrl --query Parameter.Value --output text)",
          "export AVAILABILITY_ZONES=$(aws ssm get-parameter --name /ai-research-platform/availabilityZones --query Parameter.Value --output text)",
          "npm ci",
          "npx cdk synth",
        ],
      }),

      codeBuildDefaults: {
        buildEnvironment: {
          buildImage:
            cdk.aws_codebuild.LinuxArmBuildImage.AMAZON_LINUX_2_STANDARD_3_0,
          // Some scanners require Docker-in-Docker
          privileged: true,
        },
        partialBuildSpec: cdk.aws_codebuild.BuildSpec.fromObject({
          version: "0.2",
          phases: {
            install: {
              "runtime-versions": {
                nodejs: 20,
              },
            },
          },
        }),
        rolePolicy: codeBuildRolePolicy,
      },
    });

    const appStage = new AppStage(this, APP_STAGE_ID, {
      cognitoDomainPrefix: props.cognitoDomainPrefix,
      cloudfrontUrl: props.cloudfrontUrl,
      availabilityZones: props.availabilityZones,
    });
    const deployStage = pipeline.addStage(appStage);

    // Manual approval before any deployment actions
    const approvalStep = new pipelines.ManualApprovalStep("ApproveDeployment", {
      comment:
        "Please review the synthesized CloudFormation templates and approve deployment to production.",
    });

    // Build initial platform image after approval (required for first deployment)
    // Using platformRepo.repositoryUri creates implicit CDK dependency ensuring ECR exists first
    const buildImageStep = new pipelines.CodeBuildStep(
      "BuildInitialPlatformImage",
      {
        input: source,
        env: {
          ECR_REPO_URI: platformRepo.repositoryUri,
        },
        commands: [
          // Get placeholder URL from SSM (will be corrected by RebuildPlatform later)
          "export NEXT_PUBLIC_URL=$(aws ssm get-parameter --name /ai-research-platform/cloudfrontUrl --query Parameter.Value --output text | sed 's|https://||')",
          "echo \"Building initial platform image with NEXT_PUBLIC_URL: $NEXT_PUBLIC_URL\"",
          "echo \"ECR_REPO_URI: $ECR_REPO_URI\"",

          // Build and push initial image (ECR repo already created by CDK)
          "cd app/platform",
          "aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin $(echo $ECR_REPO_URI | cut -d'/' -f1)",
          "docker build --platform linux/arm64 --build-arg NEXT_PUBLIC_URL=$NEXT_PUBLIC_URL -t $ECR_REPO_URI:latest .",
          "docker push $ECR_REPO_URI:latest",
        ],
        buildEnvironment: {
          privileged: true,
          buildImage:
            cdk.aws_codebuild.LinuxArmBuildImage.AMAZON_LINUX_2_STANDARD_3_0,
        },
      }
    );

    // Explicit dependency: BuildInitialPlatformImage only runs after ApproveDeployment is approved
    buildImageStep.addStepDependency(approvalStep);

    deployStage.addPre(approvalStep);
    deployStage.addPre(buildImageStep);

    deployStage.addPost(
      new pipelines.ShellStep("ValidateDeployment", {
        commands: ["echo 'Deployment completed successfully'"],
      })
    );

    const updatePlatformWave = pipeline.addWave("UpdatePlatform");

    updatePlatformWave.addPost(
      new pipelines.CodeBuildStep("RebuildPlatform", {
        input: source,
        commands: [
          // Query CloudFormation exports at runtime
          "export ECR_REPO_URI=$(aws cloudformation list-exports --query \"Exports[?Name=='PlatformEcrRepoUri'].Value\" --output text)",
          "export CLOUDFRONT_URL=https://$(aws cloudformation list-exports --query \"Exports[?Name=='CloudFrontDomainNameOutput'].Value\" --output text)",
          "export AUTH_REDIRECT_URI=${CLOUDFRONT_URL}/api/auth/callback",
          "export ECS_CLUSTER=$(aws cloudformation list-exports --query \"Exports[?Name=='EcsClusterName'].Value\" --output text)",
          "export ECS_SERVICE=$(aws cloudformation list-exports --query \"Exports[?Name=='PlatformServiceName'].Value\" --output text)",

          // Display exported values for debugging
          "echo \"ECR_REPO_URI: $ECR_REPO_URI\"",
          "echo \"CLOUDFRONT_URL: $CLOUDFRONT_URL\"",
          "echo \"ECS_CLUSTER: $ECS_CLUSTER\"",
          "echo \"ECS_SERVICE: $ECS_SERVICE\"",

          // Update SSM parameter with actual CloudFront URL
          "aws ssm put-parameter --name /ai-research-platform/cloudfrontUrl --value \"$CLOUDFRONT_URL\" --type String --overwrite",
          "aws ssm put-parameter --name /ai-research-platform/authRedirectUri --value \"$AUTH_REDIRECT_URI\" --type String --overwrite",

          // Build Docker image with correct NEXT_PUBLIC_URL
          "cd app/platform",
          "aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin $(echo $ECR_REPO_URI | cut -d'/' -f1)",
          "docker build --platform linux/arm64 --build-arg NEXT_PUBLIC_URL=$CLOUDFRONT_URL -t $ECR_REPO_URI:latest .",
          "docker push $ECR_REPO_URI:latest",

          // Force ECS deployment with new image
          "aws ecs update-service --cluster $ECS_CLUSTER --service $ECS_SERVICE --force-new-deployment",
        ],
        buildEnvironment: {
          privileged: true,
          buildImage:
            cdk.aws_codebuild.LinuxArmBuildImage.AMAZON_LINUX_2_STANDARD_3_0,
        },
      })
    );

    // Run database migrations as the final step
    const migrationWave = pipeline.addWave("DatabaseMigration");
    const runMigrationsStep = new pipelines.CodeBuildStep("RunMigrations", {
        commands: [
          // Get the Migration Lambda ARN from CloudFormation exports
          "export MIGRATION_FUNCTION_ARN=$(aws cloudformation list-exports --query \"Exports[?Name=='MigrationFunctionArn'].Value\" --output text)",
          "echo \"Migration Lambda ARN: $MIGRATION_FUNCTION_ARN\"",

          // Invoke the Lambda function and wait for completion
          "echo \"Invoking database migration Lambda...\"",
          "aws lambda invoke --function-name $MIGRATION_FUNCTION_ARN --invocation-type RequestResponse --log-type Tail --query 'LogResult' --output text response.json | base64 -d",

          // Display the response
          "echo \"\\nMigration Response:\"",
          "cat response.json",

          // Check for errors in the response
          "if grep -q '\"errorMessage\"' response.json; then echo '\\nMigration failed!' && exit 1; fi",
          "echo '\\nDatabase migration completed successfully!'",
        ],
        buildEnvironment: {
          buildImage:
            cdk.aws_codebuild.LinuxArmBuildImage.AMAZON_LINUX_2_STANDARD_3_0,
        },
      });
    migrationWave.addPost(runMigrationsStep);

    // Build the pipeline to ensure all resources are created
    pipeline.buildPipeline();

    // Add Lambda invocation policy to RunMigrations step using predictable function name
    // The function name is constructed from: {StageId}-{StackId}-{FunctionSuffix}
    runMigrationsStep.project.addToRolePolicy(
      new iam.PolicyStatement({
        actions: ["lambda:InvokeFunction"],
        resources: [
          `arn:aws:lambda:us-east-1:${this.account}:function:${APP_STAGE_ID}-${DATABASE_STACK_ID}-${MIGRATION_FUNCTION_SUFFIX}`,
        ],
      })
    );

    buildImageStep.project.node.addDependency(platformRepo);

    // Output the bucket name for reference
    new cdk.CfnOutput(this, "Git Remote S3 CLI Command", {
      value: `git remote add s3 s3+zip://${repository.bucket.bucketName}/repo`,
      description: "Name of the S3 bucket used for source code repository",
    });
  }
}
