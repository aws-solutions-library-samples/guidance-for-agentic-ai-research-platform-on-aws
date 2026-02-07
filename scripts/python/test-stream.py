import json

import boto3

REGION = "us-east-1"
RUNTIME_NAME = "test_non_vpc_agent-3dzGEM8Zdm"

# Initialize the STS client to get account ID
sts_client = boto3.client("sts", region_name=REGION)

# Get the current AWS account ID dynamically
account_id = sts_client.get_caller_identity()["Account"]

# Initialize the Bedrock AgentCore client
agent_core_client = boto3.client("bedrock-agentcore", region_name=REGION)

# Prepare the payload
payload = json.dumps({"input": {"prompt": "Write me a really long story"}}).encode()

# Build the ARN dynamically
agent_runtime_arn = (
    f"arn:aws:bedrock-agentcore:{REGION}:{account_id}:runtime/{RUNTIME_NAME}"
)

# Invoke the agent
response = agent_core_client.invoke_agent_runtime(
    agentRuntimeArn=agent_runtime_arn,
    runtimeSessionId="Xk9Pm2Rq8Ts1Uv5Wz3Ay4Bz8Cd1Ef3Gh5Jk7Mn9Pq0Rs2Tu4",
    payload=payload,
)


# Process and print the response
print(f"Content-Type: {response.get('contentType')}")
print(f"Status Code: {response.get('statusCode')}")
print("\nStreaming response:\n")

# Read from the StreamingBody
streaming_body = response["response"]

# Read the stream in chunks
full_response = []
try:
    # Read chunks from the streaming body
    for chunk in streaming_body.iter_chunks(chunk_size=1024):
        if chunk:
            decoded_chunk = chunk.decode("utf-8")
            print(decoded_chunk, end="", flush=True)
            full_response.append(decoded_chunk)
except AttributeError:
    # If iter_chunks doesn't exist, try reading all at once
    content = streaming_body.read().decode("utf-8")
    print(content)
    full_response.append(content)

print("\n\n--- Complete Response ---")
print("".join(full_response))
