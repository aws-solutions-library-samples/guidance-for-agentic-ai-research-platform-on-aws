import {
  BedrockAgentCoreClient,
  StartCodeInterpreterSessionCommand,
} from "@aws-sdk/client-bedrock-agentcore";
import z from "zod";
import { requireAuth } from "../context";

export const createSandbox = requireAuth
  .route({
    method: "POST",
    path: "/sandbox",
    tags: ["Sandbox"],
    description:
      "Create a new sandbox environment for code execution and return the sandbox ID",
  })
  .input(
    z.object({
      threadId: z.string().optional(),
      config: z
        .object({
          timeout: z.number().optional(),
        })
        .optional(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    try {
      const client = new BedrockAgentCoreClient({ region: "us-east-1" });

      const command = new StartCodeInterpreterSessionCommand({
        codeInterpreterIdentifier: "aws.codeinterpreter.v1",
        sessionTimeoutSeconds: 28800,
      });

      const response = await client.send(command);
      console.log(response);

      return {
        sandboxId: response.sessionId,
        createdAt: response.createdAt,
      };
    } catch (error) {
      console.error("Error creating sandbox:", error);
      throw new Error(
        `Failed to create sandbox: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  });

export const sandboxRouter = {
  createSandbox,
};
