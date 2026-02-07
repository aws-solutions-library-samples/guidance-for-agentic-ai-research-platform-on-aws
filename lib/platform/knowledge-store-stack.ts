import * as cdk from "aws-cdk-lib";
import * as bedrock from "aws-cdk-lib/aws-bedrock";
import * as kms from "aws-cdk-lib/aws-kms";
import * as s3 from "aws-cdk-lib/aws-s3";
import * as s3Vectors from "cdk-s3-vectors";
import { Construct } from "constructs";

interface KnowledgeStoreStackProps extends cdk.StackProps {}

export class KnowledgeStoreStack extends cdk.Stack {
  public readonly knowledgeBaseId: string;

  constructor(scope: Construct, id: string, props: KnowledgeStoreStackProps) {
    super(scope, id, props);

    const documentBucket = new s3.Bucket(this, "DocumentBucket", {
      bucketName: `ai-res-plat-kb-source-${cdk.Aws.REGION}-${cdk.Aws.ACCOUNT_ID}`,
      encryption: s3.BucketEncryption.S3_MANAGED,
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      versioned: true,
      lifecycleRules: [
        {
          id: "DeleteOldVersions",
          enabled: true,
          noncurrentVersionExpiration: cdk.Duration.days(30),
        },
      ],
    });

    const encryptionKey = new kms.Key(this, "VectorBucketKey", {
      description: "KMS key for S3 vector bucket encryption",
      enableKeyRotation: true,
    });

    // Grant Bedrock service permission to use the KMS key
    encryptionKey.addToResourcePolicy(
      new cdk.aws_iam.PolicyStatement({
        sid: "AllowBedrockAccess",
        effect: cdk.aws_iam.Effect.ALLOW,
        principals: [new cdk.aws_iam.ServicePrincipal("bedrock.amazonaws.com")],
        actions: [
          "kms:Encrypt",
          "kms:Decrypt",
          "kms:GenerateDataKey*",
          "kms:DescribeKey",
        ],
        resources: ["*"],
        conditions: {
          StringEquals: {
            "aws:SourceAccount": cdk.Aws.ACCOUNT_ID,
          },
        },
      })
    );

    const vectorBucket = new s3Vectors.Bucket(this, "VectorBucket", {
      vectorBucketName: `poc-vector-bucket-research-platform-${cdk.Aws.REGION}-${cdk.Aws.ACCOUNT_ID}`,
      // Optional encryption configuration
      encryptionConfiguration: {
        sseType: "aws:kms", // 'AES256' | 'aws:kms'
        kmsKey: encryptionKey, // Required when sseType is 'aws:kms'
      },
    });

    const vectorIndex = new s3Vectors.Index(this, "VectorIndex", {
      vectorBucketName: vectorBucket.vectorBucketName, // REQUIRED
      indexName: `poc-vector-index-research-platform`, // REQUIRED
      dataType: "float32", // REQUIRED (only 'float32' supported)
      dimension: 1024, // REQUIRED (1-4096)
      distanceMetric: "cosine", // REQUIRED ('euclidean' | 'cosine')
      metadataConfiguration: {
        nonFilterableMetadataKeys: ["AMAZON_BEDROCK_TEXT", "AMAZON_BEDROCK_METADATA"],
      },
    });

    vectorIndex.node.addDependency(vectorBucket);

    const knowledgeBase = new s3Vectors.KnowledgeBase(this, "KnowledgeBase", {
      knowledgeBaseName: "poc-knowledge-base-research-platform", // REQUIRED
      vectorBucketArn: vectorBucket.vectorBucketArn, // REQUIRED
      indexArn: vectorIndex.indexArn, // REQUIRED
      // REQUIRED knowledge base configuration
      knowledgeBaseConfiguration: {
        embeddingModelArn:
          `arn:aws:bedrock:${cdk.Aws.REGION}::foundation-model/amazon.titan-embed-text-v2:0`, // REQUIRED
        embeddingDataType: "FLOAT32", // Optional: 'BINARY' | 'FLOAT32'
        dimensions: "1024", // Optional: dimensions as string
      },
    });

    knowledgeBase.node.addDependency(vectorIndex);
    knowledgeBase.node.addDependency(vectorBucket);

    // Export knowledgeBaseId for use by other stacks
    this.knowledgeBaseId = knowledgeBase.knowledgeBaseId;

    const dataSource = new bedrock.CfnDataSource(this, "data-source", {
      name: "poc-data-source",
      knowledgeBaseId: knowledgeBase.knowledgeBaseId,
      dataSourceConfiguration: {
        type: "S3",
        s3Configuration: {
          bucketArn: documentBucket.bucketArn,
        },
      },
    });

    dataSource.node.addDependency(knowledgeBase);

    documentBucket.grantRead(knowledgeBase.role);

    // Export knowledge base resources for use by other stacks
    new cdk.CfnOutput(this, "KnowledgeBaseId", {
      value: knowledgeBase.knowledgeBaseId,
      exportName: "KnowledgeBaseId",
      description: "Bedrock Knowledge Base ID",
    });

    new cdk.CfnOutput(this, "KnowledgeBaseArn", {
      value: knowledgeBase.knowledgeBaseArn,
      exportName: "KnowledgeBaseArn",
      description: "Bedrock Knowledge Base ARN",
    });

    new cdk.CfnOutput(this, "DocumentBucketName", {
      value: documentBucket.bucketName,
      exportName: "KnowledgeBaseDocumentBucket",
      description: "S3 bucket for knowledge base source documents",
    });
  }
}
