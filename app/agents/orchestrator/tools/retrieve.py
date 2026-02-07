import json

import boto3
from strands import tool

runtime_client = boto3.client(
    "bedrock-agent-runtime",
    region_name="us-east-1",
)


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
    response = runtime_client.retrieve(
        knowledgeBaseId="VNV9ANQNJB",
        retrievalQuery={"text": query},
        retrievalConfiguration={
            "vectorSearchConfiguration": {
                "numberOfResults": 5,
            }
        },
    )

    return json.dumps(response["retrievalResults"], indent=2, default=str)
