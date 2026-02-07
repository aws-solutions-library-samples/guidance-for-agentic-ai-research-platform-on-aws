import argparse
import boto3

# Refer to the latest documentation on supported AZs for AgentCore VPC
# connectivity:
#
#   https://docs.aws.amazon.com/bedrock-agentcore/latest/devguide/agentcore-vpc.html
#
supp_azs = {
    "us-east-1": ["use1-az1", "use1-az2", "use1-az4"],
    "us-east-2": ["use2-az1", "use2-az2", "use2-az3"],
    "us-west-2": ["usw2-az1", "usw2-az2", "usw2-az3"],
    "ap-southeast-2": ["apse2-az1", "apse2-az2", "apse2-az3"],
    "ap-south-1": ["aps1-az1", "aps1-az2", "aps1-az3"],
    "ap-southeast-1": ["apse1-az1", "apse1-az2", "apse1-az3"],
    "ap-northeast-1": ["apne1-az1", "apne1-az2", "apne1-az4"],
    "eu-west-1": ["euw1-az1", "euw1-az2", "euw1-az3"],
    "eu-central-1": ["euc1-az1", "euc1-az2", "euc1-az3"]
}

max_azs = 2


def get_supported_azs(region):
    """Get availability zones that are supported for AgentCore VPC."""
    ec2 = boto3.client('ec2', region_name=region) if region else boto3.client('ec2')
    response = ec2.describe_availability_zones()

    # Filter AZs that are in the supported list for this region
    supported_zone_ids = supp_azs.get(region, [])
    filtered_azs = [
        az['ZoneName']
        for az in response['AvailabilityZones']
        if az['ZoneId'] in supported_zone_ids
    ]

    # Sort and limit to max_azs
    return sorted(filtered_azs)[:max_azs]


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Get supported availability zones for AgentCore VPC")
    parser.add_argument("-r", "--region", default="us-east-1",
                        help="AWS region (optional, defaults to us-east-1)")
    args = parser.parse_args()

    azs = get_supported_azs(args.region)
    print(",".join(azs))
