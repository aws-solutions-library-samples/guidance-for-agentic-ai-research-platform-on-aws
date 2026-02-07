import json

import boto3

runtime_client = boto3.client(
    "bedrock-agent-runtime",
    region_name="us-east-1",
)


response = runtime_client.retrieve(
    knowledgeBaseId="VNV9ANQNJB",
    retrievalQuery={"text": "What economic forecasts are there?"},
    retrievalConfiguration={
        "vectorSearchConfiguration": {
            "numberOfResults": 5,  # Number of results to return (optional, default varies)
        }
    },
)

print(json.dumps(response["retrievalResults"], indent=2, default=str))
