#!/bin/bash
set -e
set -x

# This deployment will default to us-east-1 by design.
export AWS_REGION=us-east-1
export AWS_ACCOUNT_ID=$(aws sts get-caller-identity --query Account --output text)

export COGNITO_DOMAIN_PREFIX="ai-research-platform-$AWS_REGION-$AWS_ACCOUNT_ID"
export CLOUDFRONT_URL="http://localhost"
export AUTH_REDIRECT_URI=${CLOUDFRONT_URL}/api/auth/callback
export AVAILABILITY_ZONES=$(python ./bin/get_supp_azs.py -r $AWS_REGION)

echo "AWS Account:    $AWS_ACCOUNT_ID"
echo "AWS Region:     $AWS_REGION"
echo "Cognito Domain: $COGNITO_DOMAIN_PREFIX"
echo "Avail. Zones:   $AVAILABILITY_ZONES"

# Default SYNTH_ONLY to 1 if not set externally
SYNTH_ONLY=${SYNTH_ONLY:-0}

npm ci
npm install -g pnpm

cd app/platform
pnpm install

cd ../agents/base 
uv sync

cd ../../../

npm run cdk bootstrap
npm run cdk synth

# Deploy only if SYNTH_ONLY is 0
if (( $SYNTH_ONLY ))
then
    exit
fi

aws ssm put-parameter --name "/ai-research-platform/cognitoDomainPrefix" --value "$COGNITO_DOMAIN_PREFIX" --type String --region $AWS_REGION --overwrite
aws ssm put-parameter --name "/ai-research-platform/cloudfrontUrl" --value "$CLOUDFRONT_URL" --type String --region $AWS_REGION --overwrite
aws ssm put-parameter --name "/ai-research-platform/authRedirectUri" --value "$AUTH_REDIRECT_URI" --type String --region $AWS_REGION --overwrite
aws ssm put-parameter --name "/ai-research-platform/availabilityZones" --value "$AVAILABILITY_ZONES" --type String --region $AWS_REGION --overwrite

npx cdk deploy --require-approval=never AiResPlatPipeline
