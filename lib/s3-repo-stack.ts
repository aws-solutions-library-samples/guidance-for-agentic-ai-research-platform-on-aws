import * as cdk from "aws-cdk-lib";
import * as s3 from "aws-cdk-lib/aws-s3";
import { Construct } from "constructs";

interface S3RepoStackProps extends cdk.StackProps {}

export class S3RepoStack extends cdk.Stack {
  public readonly bucket: s3.Bucket;

  constructor(scope: Construct, id: string, props: S3RepoStackProps) {
    super(scope, id, props);

    const bucket = new s3.Bucket(this, "RepoBucket", {
      versioned: true,
      encryption: s3.BucketEncryption.S3_MANAGED,
      bucketName: cdk.PhysicalName.GENERATE_IF_NEEDED,
      lifecycleRules: [
        {
          id: "CleanupOldVersions",
          enabled: true,
          noncurrentVersionExpiration: cdk.Duration.days(30),
          expiredObjectDeleteMarker: true,
        },
      ],
    });

    this.bucket = bucket;
  }
}
