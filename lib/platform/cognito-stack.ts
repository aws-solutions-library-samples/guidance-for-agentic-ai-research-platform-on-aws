import * as cdk from "aws-cdk-lib";
import * as cognito from "aws-cdk-lib/aws-cognito";
import * as secretsmanager from "aws-cdk-lib/aws-secretsmanager";
import { Construct } from "constructs";

interface CognitoStackProps extends cdk.StackProps {
  route53domain: string;
  cognitoDomainPrefix: string;
}

export class CognitoStack extends cdk.Stack {
  public readonly userPool: cognito.UserPool;
  public readonly userPoolDomain: cognito.UserPoolDomain;
  public readonly userPoolClient: cognito.UserPoolClient;
  public readonly userPoolClientSecret: secretsmanager.Secret;

  constructor(scope: Construct, id: string, props: CognitoStackProps) {
    super(scope, id, props);

    const userPool = new cognito.UserPool(this, "UserPool", {
      selfSignUpEnabled: false,
      signInCaseSensitive: false,
      signInAliases: {
        email: true,
      },
      passwordPolicy: {
        minLength: 8,
        requireUppercase: true,
        requireDigits: true,
        requireSymbols: true,
      },

      standardAttributes: {
        email: {
          required: true,
          mutable: false,
        },
        fullname: {
          required: true,
          mutable: true,
        },
      },
      accountRecovery: cognito.AccountRecovery.EMAIL_ONLY,
    });

    this.userPool = userPool;

    const userPoolDomain = new cognito.UserPoolDomain(this, "UserPoolDomain", {
      userPool,
      cognitoDomain: {
        domainPrefix: props.cognitoDomainPrefix,
      },
      managedLoginVersion: cognito.ManagedLoginVersion.NEWER_MANAGED_LOGIN,
    });

    this.userPoolDomain = userPoolDomain;

    const userPoolClient = new cognito.UserPoolClient(this, "UserPoolClient", {
      userPool,
      generateSecret: true,
      authFlows: {
        userPassword: true,
      },
      oAuth: {
        flows: {
          authorizationCodeGrant: true,
        },
        scopes: [
          cognito.OAuthScope.EMAIL,
          cognito.OAuthScope.OPENID,
          cognito.OAuthScope.PHONE,
          cognito.OAuthScope.PROFILE,
        ],
        callbackUrls: [
          `http://localhost:8000/api/auth/callback`,
          `https://${props.route53domain}/api/auth/callback`,
        ],
      },
      idTokenValidity: cdk.Duration.days(1),
      accessTokenValidity: cdk.Duration.days(1),
      refreshTokenValidity: cdk.Duration.days(1),
    });

    this.userPoolClient = userPoolClient;

    // Store the client secret in Secrets Manager
    const userPoolClientSecret = new secretsmanager.Secret(
      this,
      "CognitoClientSecret",
      {
        description: "Cognito User Pool Client Secret for OAuth authentication",
        secretStringValue: userPoolClient.userPoolClientSecret,
      }
    );

    this.userPoolClientSecret = userPoolClientSecret;

    new cognito.CfnManagedLoginBranding(this, "Styling", {
      clientId: userPoolClient.userPoolClientId,
      userPoolId: userPool.userPoolId,
      useCognitoProvidedValues: true,
    });

    new cdk.CfnOutput(this, "UserPoolId", {
      value: userPool.userPoolId,
      exportName: "CognitoUserPoolId",
      description: "Cognito User Pool ID",
    });
  }
}
