import {
  BedrockAgentCoreClient,
  InvokeAgentRuntimeCommand,
} from "@aws-sdk/client-bedrock-agentcore";
import { STSClient, GetCallerIdentityCommand } from "@aws-sdk/client-sts";

const REGION = "us-east-1";
const RUNTIME_NAME = "test_non_vpc_agent-3dzGEM8Zdm";

const client = new BedrockAgentCoreClient({ region: REGION });
const stsClient = new STSClient({ region: REGION });

// Function to get the current AWS account ID
async function getAccountId(): Promise<string> {
  const command = new GetCallerIdentityCommand({});
  const response = await stsClient.send(command);
  if (!response.Account) {
    throw new Error("Failed to get AWS account ID");
  }
  return response.Account;
}

// Function to invoke AgentCore Bedrock
export async function callAgentCore(input_text: string) {
  // Get the current AWS account ID dynamically
  const accountId = await getAccountId();

  // Prepare the payload
  const payload = JSON.stringify({ input: { prompt: input_text } });

  // Invoke the agent
  const command = new InvokeAgentRuntimeCommand({
    agentRuntimeArn: `arn:aws:bedrock-agentcore:${REGION}:${accountId}:runtime/${RUNTIME_NAME}`,
    runtimeSessionId: "Xk9Pm2Rq8Ts1Uv5Wz3Ay4Bz8Cd1Ef3Gh5Jk7Mn9Pq0Rs2Tu4",
    payload: new TextEncoder().encode(payload),
    contentType: "application/json",
  });

  const response = await client.send(command);

  const textResponse = await response.response?.transformToString();

  console.log(textResponse);
}

(async () => {
  await callAgentCore("Hey there!");
})();
