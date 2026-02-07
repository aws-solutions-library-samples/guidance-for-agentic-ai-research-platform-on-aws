#!/usr/bin/env node
import * as cdk from "aws-cdk-lib";
import { PipelineStack } from "../lib/pipeline-stack";

// Configuration from environment variables
// In CI/CD: Set by synth step from SSM Parameter Store
// Locally: Set via shell exports or .env file
const config = {
  cognitoDomainPrefix: process.env.COGNITO_DOMAIN_PREFIX,
  cloudfrontUrl: process.env.CLOUDFRONT_URL,
  availabilityZones: process.env.AVAILABILITY_ZONES?.split(","),
};

if (
  !config.cognitoDomainPrefix ||
  !config.cloudfrontUrl ||
  !config.availabilityZones
) {
  throw new Error(
    "Missing required environment variables. Set:\n" +
      "  COGNITO_DOMAIN_PREFIX\n" +
      "  CLOUDFRONT_URL\n" +
      "  AVAILABILITY_ZONES (comma-separated)\n\n" +
      "Example:\n" +
      '  export COGNITO_DOMAIN_PREFIX="your-prefix"\n' +
      '  export CLOUDFRONT_URL="https://xxx.cloudfront.net"\n' +
      '  export AVAILABILITY_ZONES="us-east-1a,us-east-1c"'
  );
}

const app = new cdk.App();

new PipelineStack(app, "AiResPlatPipeline", {
  description: "PipelineStack - CI/CD pipeline for deploying the AI Research Platform with self-mutation and multi-stage deployment (SO9666)",
  cognitoDomainPrefix: config.cognitoDomainPrefix,
  cloudfrontUrl: config.cloudfrontUrl,
  availabilityZones: config.availabilityZones,
  env: {
    region: "us-east-1",
  },
});
