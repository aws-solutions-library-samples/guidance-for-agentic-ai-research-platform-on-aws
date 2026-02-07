import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as lambda from "aws-cdk-lib/aws-lambda";
import * as lambdanode from "aws-cdk-lib/aws-lambda-nodejs";
import * as rds from "aws-cdk-lib/aws-rds";
import { Construct } from "constructs";

interface DatabaseStackProps extends cdk.StackProps {
  vpc: ec2.Vpc;
}

export class DatabaseStack extends cdk.Stack {
  public readonly database: rds.DatabaseInstance;
  public readonly databaseSecurityGroup: ec2.SecurityGroup;
  public readonly databaseResourceId: string;
  public readonly migrationFunction: lambdanode.NodejsFunction;

  constructor(scope: Construct, id: string, props: DatabaseStackProps) {
    super(scope, id, props);

    // **** RDS PostgreSQL ****

    const dbSecurityGroup = new ec2.SecurityGroup(
      this,
      "DatabaseSecurityGroup",
      {
        vpc: props.vpc,
        description: "Security group for RDS PostgreSQL instance",
        allowAllOutbound: true,
      }
    );
    this.databaseSecurityGroup = dbSecurityGroup;

    const database = new rds.DatabaseInstance(this, "Database", {
      engine: rds.DatabaseInstanceEngine.postgres({
        version: rds.PostgresEngineVersion.VER_17_5,
      }),
      instanceType: ec2.InstanceType.of(
        ec2.InstanceClass.T4G,
        ec2.InstanceSize.MICRO
      ),
      storageEncrypted: true,
      vpc: props.vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS },
      securityGroups: [dbSecurityGroup],
      databaseName: "platformdb",
      credentials: rds.Credentials.fromGeneratedSecret("postgres"),
      backupRetention: cdk.Duration.days(7),
      allocatedStorage: 20,
      iamAuthentication: true,
      deletionProtection: true,
    });

    // add password rotation
    // database.addRotationSingleUser({
    //   automaticallyAfter: cdk.Duration.days(30)
    // })

    this.database = database;
    this.databaseResourceId = database.instanceResourceId!;

    // Security group for Lambda functions
    const lambdaSecurityGroup = new ec2.SecurityGroup(
      this,
      "LambdaSecurityGroup",
      {
        vpc: props.vpc,
        description: "Security group for Lambda function",
        allowAllOutbound: true,
      }
    );

    // Allow Lambda to connect to the database
    dbSecurityGroup.addIngressRule(
      lambdaSecurityGroup,
      ec2.Port.tcp(5432),
      "Allow Lambda to connect to database"
    );

    const migrationFunction = new lambdanode.NodejsFunction(
      this,
      "DbMigrationFunction",
      {
        functionName: `${this.stackName}-DbMigrationFunction`,
        entry: "./app/database/migrate.ts",
        runtime: lambda.Runtime.NODEJS_22_X,
        architecture: lambda.Architecture.ARM_64,
        vpc: props.vpc,
        vpcSubnets: {
          subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
        },
        securityGroups: [lambdaSecurityGroup],
        timeout: cdk.Duration.minutes(5),
        environment: {
          DATABASE_SECRET_NAME: database.secret!.secretName,
          DATABASE_SCHEMA: "platformdb",
        },
        depsLockFilePath: "./app/database/package-lock.json",
        bundling: {
          platform: "linux/arm64",
          nodeModules: ["prisma", "@prisma/client", "aws-sdk"],
          commandHooks: {
            beforeInstall: (inputDir, outputDir) => [
              `cp -r ${inputDir}/prisma ${outputDir}`,
            ],
            beforeBundling: () => [],
            afterBundling: () => [],
          },
        },
      }
    );

    // Grant the migration function permission to read the database secret
    database.secret!.grantRead(migrationFunction);

    // Grant IAM database authentication to the migration function
    migrationFunction.addToRolePolicy(
      new cdk.aws_iam.PolicyStatement({
        sid: "RDSIAMAuth",
        effect: cdk.aws_iam.Effect.ALLOW,
        actions: ["rds-db:connect"],
        resources: [
          `arn:aws:rds-db:${this.region}:${this.account}:dbuser:${database.instanceResourceId}/iam_user`,
        ],
      })
    );

    // Export the migration function for pipeline use
    this.migrationFunction = migrationFunction;

    // Export the migration function ARN for pipeline use
    new cdk.CfnOutput(this, "MigrationFunctionArn", {
      value: migrationFunction.functionArn,
      exportName: "MigrationFunctionArn",
    });
  }
}
