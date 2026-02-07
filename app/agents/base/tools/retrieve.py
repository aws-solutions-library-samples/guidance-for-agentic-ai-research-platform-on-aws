import json
import os

import boto3
from strands import tool

# Get region from environment (AWS_REGION is set automatically by AWS runtime environments)
region = os.environ.get("AWS_REGION", "us-east-1")

runtime_client = boto3.client(
    "bedrock-agent-runtime",
    region_name=region,
)

# Get knowledge base ID from environment variable
KNOWLEDGE_BASE_ID = os.environ.get("KNOWLEDGE_BASE_ID")


@tool(
    name="retrieve-kb-data",
    context=True,
    inputSchema={
        "json": {
            "type": "object",
            "properties": {
                "query": {
                    "type": "string",
                    "description": "The search query to retrieve relevant information from the knowledge base",
                }
            },
            "required": ["query"],
        }
    },
)
def retrieve_kb_data(query: str):
    """Retrieve relevant information from the knowledge base.
    This tool is essential for searching and retrieving data from the knowledge base
    based on a natural language query.
    """
    if not KNOWLEDGE_BASE_ID:
        return json.dumps({
            "error": "KNOWLEDGE_BASE_ID environment variable is not set"
        })

    response = runtime_client.retrieve(
        knowledgeBaseId=KNOWLEDGE_BASE_ID,
        retrievalQuery={"text": query},
        retrievalConfiguration={
            "vectorSearchConfiguration": {
                "numberOfResults": 5,
            }
        },
    )

    return json.dumps(response["retrievalResults"], indent=2, default=str)
