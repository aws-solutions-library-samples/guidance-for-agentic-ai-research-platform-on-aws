import {
  BedrockAgentCoreClient,
  InvokeAgentRuntimeCommand,
  StartCodeInterpreterSessionCommand,
} from "@aws-sdk/client-bedrock-agentcore";
import z from "zod";
import { requireAuth } from "../context";
import { streamContext } from "../lib/resumable-stream-context";
import { withPrisma } from "@/lib/prisma";

export const executeThread = requireAuth
  .route({
    method: "POST",
    path: "/execute-thread",
    tags: ["Execute"],
    description:
      "Execute a thread by sending a prompt to the agent service and streaming the response",
  })
  .input(
    z.object({
      prompt: z.string().optional(), // Optional for page reloads/resumes
      threadId: z.string(),
      executionId: z.string().optional(), // For resuming streams - reuse same executionId
      agentId: z.string().optional(),
      resumeAt: z.number().optional(), // For resuming streams - position to resume from
    })
  )
  .handler(async function* ({ input, context }) {
    // Fetch thread and update sandbox if needed using withPrisma
    const threadData = await withPrisma(async (db) => {
      const thread = await db.thread.findUnique({
        where: { id: input.threadId },
      });

      if (!thread) {
        throw new Error("Thread not found");
      }

      // Check if sandbox is expired or doesn't exist
      const currentTime = new Date();
      const isExpired =
        !thread.sandboxExpiry || currentTime > thread.sandboxExpiry;

      if (isExpired) {
        console.log("Sandbox expired or not found, creating new sandbox...");

        // Create new sandbox
        const client = new BedrockAgentCoreClient({ region: "us-east-1" });
        const command = new StartCodeInterpreterSessionCommand({
          codeInterpreterIdentifier: "aws.codeinterpreter.v1",
          sessionTimeoutSeconds: 28800,
        });

        const sandboxResponse = await client.send(command);
        console.log("New sandbox created:", sandboxResponse.sessionId);

        // Update thread with new sandbox info
        const updatedThread = await db.thread.update({
          where: { id: input.threadId },
          data: {
            sandboxId: sandboxResponse.sessionId || "",
            sandboxExpiry: sandboxResponse.createdAt
              ? new Date(sandboxResponse.createdAt.getTime() + 28800 * 1000)
              : new Date(Date.now() + 28800 * 1000),
          },
        });

        return updatedThread;
      }

      return thread;
    });

    try {
      if (process.env.NODE_ENV === "development") {
        // Use resumable stream for development environment
        let executionId = input.executionId;
        if (!executionId) {
          executionId = `exec-${Date.now()}-${Math.random()
            .toString(36)
            .substr(2, 9)}`;
          console.log(`Generated new executionId: ${executionId}`);
        }

        // Check database for last message to determine if stream is in progress
        const streamCheckResult = await withPrisma(async (db) => {
          const lastMessage = await db.message.findFirst({
            where: { threadId: input.threadId },
            orderBy: { createdAt: "desc" },
          });

          let isExistingStream = false;
          let existingExecutionId: string | undefined;

          if (lastMessage?.role === "user" && lastMessage.metadata) {
            const metadata = lastMessage.metadata as Record<string, unknown>;
            existingExecutionId = metadata.executionId as string | undefined;

            if (existingExecutionId && !input.prompt) {
              isExistingStream = true;
            }
          }

          return { isExistingStream, existingExecutionId };
        });

        let isExistingStream = streamCheckResult.isExistingStream;
        if (isExistingStream && streamCheckResult.existingExecutionId) {
          executionId = streamCheckResult.existingExecutionId;
          console.log(
            `Resuming existing stream with executionId: ${executionId}`
          );
        }

        // Validate that we have either a prompt (new stream) or an executionId (resume)
        if (!input.prompt && !isExistingStream) {
          throw new Error(
            "Either prompt must be provided for new streams, or an existing stream must be resumable"
          );
        }

        // Create a stream factory function that makes the fetch request
        const makeAgentStream = (): ReadableStream<string> => {
          return new ReadableStream({
            async start(controller) {
              try {
                const response = await fetch(
                  "http://localhost:8080/invocations",
                  {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      input: {
                        prompt: input.prompt,
                        agentId: input.agentId,
                        threadId: input.threadId,
                        executionId: executionId,
                      },
                    }),
                  }
                );

                if (!response.ok) {
                  throw new Error(
                    `Agent service responded with status ${response.status}`
                  );
                }

                if (!response.body) {
                  throw new Error("No response body available");
                }

                const reader = response.body
                  .pipeThrough(new TextDecoderStream())
                  .getReader();

                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  controller.enqueue(value);
                }

                controller.close();
              } catch (error) {
                controller.error(error);
              }
            },
          });
        };

        const streamId = `${input.threadId}-${executionId}`;

        console.log(
          isExistingStream
            ? `Resuming stream: ${streamId}`
            : `Creating new stream: ${streamId}`
        );

        const resumableStream = await streamContext.resumableStream(
          streamId,
          makeAgentStream,
          input.resumeAt
        );

        if (!resumableStream) {
          console.log(
            `Stream ${streamId} is already complete. No streaming needed.`
          );
          return;
        }

        const reader = resumableStream.getReader();

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const lines = value.split("\n").filter((line) => line.trim());
            for (const line of lines) {
              try {
                const parsed = JSON.parse(line);
                yield parsed;
              } catch (error) {
                console.warn("Failed to parse JSON line: %s", JSON.stringify(line));
              }
            }
          }
        } finally {
          reader.releaseLock();
        }
      }

      if (process.env.NODE_ENV === "production") {
        let executionId = input.executionId;
        if (!executionId) {
          executionId = `exec-${Date.now()}-${Math.random()
            .toString(36)
            .substr(2, 9)}`;
          console.log(`Generated new executionId: ${executionId}`);
        }

        // Check database for last message to determine if stream is in progress
        const streamCheckResult = await withPrisma(async (db) => {
          const lastMessage = await db.message.findFirst({
            where: { threadId: input.threadId },
            orderBy: { createdAt: "desc" },
          });

          let isExistingStream = false;
          let existingExecutionId: string | undefined;

          if (lastMessage?.role === "user" && lastMessage.metadata) {
            const metadata = lastMessage.metadata as Record<string, unknown>;
            existingExecutionId = metadata.executionId as string | undefined;

            if (existingExecutionId && !input.prompt) {
              isExistingStream = true;
            }
          }

          return { isExistingStream, existingExecutionId };
        });

        let isExistingStream = streamCheckResult.isExistingStream;
        if (isExistingStream && streamCheckResult.existingExecutionId) {
          executionId = streamCheckResult.existingExecutionId;
          console.log(
            `Resuming existing stream with executionId: ${executionId}`
          );
        }

        // Validate that we have either a prompt (new stream) or an executionId (resume)
        if (!input.prompt && !isExistingStream) {
          throw new Error(
            "Either prompt must be provided for new streams, or an existing stream must be resumable"
          );
        }

        // Get the updated thread with sandbox info
        const updatedThread = await withPrisma(async (db) => {
          return db.thread.findUnique({
            where: { id: input.threadId },
          });
        });

        if (!updatedThread?.sandboxId) {
          throw new Error("No sandbox ID available");
        }

        const agentRuntimeArn = process.env.BASE_AGENT_ARN as string;

        const makeAgentStream = (): ReadableStream<string> => {
          return new ReadableStream({
            async start(controller) {
              try {
                console.log("[Production Stream] Starting agent stream...");

                const payload = JSON.stringify({
                  input: {
                    prompt: input.prompt,
                    threadId: input.threadId,
                    agentId: input.agentId,
                    executionId: executionId,
                  },
                });

                console.log("[Production Stream] Payload:", payload);

                const client = new BedrockAgentCoreClient({
                  region: "us-east-1",
                });
                const command = new InvokeAgentRuntimeCommand({
                  agentRuntimeArn: agentRuntimeArn,
                  runtimeSessionId: `${threadData.id}-${threadData.userId}`,
                  payload: new TextEncoder().encode(payload),
                  contentType: "application/json",
                });

                console.log(
                  "[Production Stream] Sending command to Bedrock..."
                );
                const response = await client.send(command);
                console.log(
                  "[Production Stream] Response status:",
                  response.statusCode
                );
                console.log(
                  "[Production Stream] Response contentType:",
                  response.contentType
                );

                const streamingBody = response.response;

                if (!streamingBody) {
                  console.error(
                    "[Production Stream] No response body available"
                  );
                  throw new Error("No response body available");
                }

                console.log("[Production Stream] Starting to read chunks...");
                console.log(
                  "[Production Stream] streamingBody type:",
                  typeof streamingBody
                );
                console.log(
                  "[Production Stream] streamingBody constructor:",
                  streamingBody?.constructor?.name
                );

                if (streamingBody) {
                  console.log(
                    "[Production Stream] Available methods:",
                    Object.getOwnPropertyNames(
                      Object.getPrototypeOf(streamingBody)
                    )
                  );
                }

                let chunkCount = 0;

                try {
                  for await (const chunk of streamingBody as AsyncIterable<Uint8Array>) {
                    if (chunk) {
                      chunkCount++;
                      const decodedChunk = new TextDecoder().decode(chunk);
                      console.log("[Production Stream] Chunk %d: %s", chunkCount, JSON.stringify(decodedChunk.substring(0, 100)));
                      controller.enqueue(decodedChunk);
                    }
                  }
                } catch (iterError) {
                  console.error(
                    "[Production Stream] Iteration error:",
                    iterError
                  );

                  if (
                    streamingBody &&
                    "transformToString" in streamingBody &&
                    typeof (streamingBody as any).transformToString ===
                      "function"
                  ) {
                    console.log(
                      "[Production Stream] Falling back to transformToString..."
                    );
                    const fullText = await (
                      streamingBody as any
                    ).transformToString();
                    console.log(
                      "[Production Stream] Got full text, length:",
                      fullText?.length
                    );
                    controller.enqueue(fullText || "");
                  } else {
                    throw iterError;
                  }
                }

                console.log(
                  `[Production Stream] Stream complete. Total chunks: ${chunkCount}`
                );
                controller.close();
              } catch (error) {
                console.error("[Production Stream] Error:", error);
                controller.error(error);
              }
            },
          });
        };

        const streamId = `${input.threadId}-${executionId}`;

        console.log(
          isExistingStream
            ? `Resuming stream: ${streamId}`
            : `Creating new stream: ${streamId}`
        );

        const resumableStream = await streamContext.resumableStream(
          streamId,
          makeAgentStream,
          input.resumeAt
        );

        if (!resumableStream) {
          console.log(
            `Stream ${streamId} is already complete. No streaming needed.`
          );
          return;
        }

        const reader = resumableStream.getReader();

        console.log("[Production Stream] Reading from resumable stream...");
        let readCount = 0;

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              console.log(
                `[Production Stream] Stream done. Total reads: ${readCount}`
              );
              break;
            }

            readCount++;
            console.log("[Production Stream] Read %d, value length: %d", readCount, value?.length);
            console.log("[Production Stream] Read %d, value sample: %s", readCount, JSON.stringify(value?.substring(0, 200)));

            const lines = value.split("\n").filter((line) => line.trim());
            console.log("[Production Stream] Found %d lines to parse", lines.length);

            for (const line of lines) {
              try {
                const parsed = JSON.parse(line);
                console.log("[Production Stream] Yielding parsed object: %s", JSON.stringify(parsed));
                yield parsed;
              } catch (error) {
                console.warn("[Production Stream] Failed to parse JSON line: %s", JSON.stringify(line));
              }
            }
          }
        } finally {
          reader.releaseLock();
          console.log("[Production Stream] Reader lock released");
        }
      }
    } catch (error) {
      console.error("Error executing thread:", error);
      throw new Error(
        `Failed to execute thread: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  });

export const testAgent = requireAuth
  .route({
    method: "POST",
    path: "/test-agent",
    tags: ["Execute"],
    description: "Test agent route",
  })
  .input(
    z.object({
      arn: z.string().optional(),
      prompt: z.string(),
      qualifier: z.string().optional(),
    })
  )
  .output(
    z.object({
      response: z.string(),
    })
  )
  .handler(async ({ input }) => {
    try {
      const client = new BedrockAgentCoreClient({ region: "us-east-1" });

      const payload = JSON.stringify({
        input: {
          prompt: input.prompt,
          threadId: "dc6330ee-4ab1-4111-8855-ac8231131ed4",
        },
      });

      const command = new InvokeAgentRuntimeCommand({
        agentRuntimeArn:
          input.arn || (process.env.BASE_AGENT_ARN as string),
        runtimeSessionId: "Xk9Pm2Rq8Ts1Uv5Wz3Ay4Bz8Cd1Ef3Gh5Jk7Mn9Pq0Rs2Tu4",
        payload: new TextEncoder().encode(payload),
        contentType: "application/json",
        qualifier: input.qualifier || undefined,
      });

      const response = await client.send(command);

      const textResponse = await response.response?.transformToString();

      console.log(textResponse);

      return {
        response: textResponse || "",
      };
    } catch (error) {
      console.log(error);
      throw new Error(
        `Failed to invoke agent: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  });

export const executeOrchestrator = requireAuth
  .route({
    method: "POST",
    path: "/execute-orchestrator",
    tags: ["Execute"],
    description:
      "Execute a project with the orchestrator agent by sending a prompt to the agent service and streaming the response",
  })
  .input(
    z.object({
      prompt: z.string().optional(),
      projectId: z.string(),
      executionId: z.string().optional(),
      agentId: z.string().optional(),
      resumeAt: z.number().optional(),
    })
  )
  .handler(async function* ({ input, context }) {
    try {
      const project = await withPrisma(async (db) => {
        return db.project.findUnique({
          where: { id: input.projectId },
        });
      });

      if (!project) {
        throw new Error("Project not found");
      }

      if (process.env.NODE_ENV === "development") {
        let executionId = input.executionId;
        if (!executionId) {
          executionId = `exec-${Date.now()}-${Math.random()
            .toString(36)
            .substr(2, 9)}`;
          console.log(`Generated new executionId: ${executionId}`);
        }

        // Check database for last message to determine if stream is in progress
        const streamCheckResult = await withPrisma(async (db) => {
          const lastMessage = await db.projectMessages.findFirst({
            where: { projectId: input.projectId },
            orderBy: { createdAt: "desc" },
          });

          let isExistingStream = false;
          let existingExecutionId: string | undefined;

          if (lastMessage?.role === "user" && lastMessage.metadata) {
            const metadata = lastMessage.metadata as Record<string, unknown>;
            existingExecutionId = metadata.executionId as string | undefined;

            if (existingExecutionId && !input.prompt) {
              isExistingStream = true;
            }
          }

          return { isExistingStream, existingExecutionId };
        });

        let isExistingStream = streamCheckResult.isExistingStream;
        if (isExistingStream && streamCheckResult.existingExecutionId) {
          executionId = streamCheckResult.existingExecutionId;
          console.log(
            `Resuming existing stream with executionId: ${executionId}`
          );
        }

        // Validate that we have either a prompt (new stream) or an executionId (resume)
        if (!input.prompt && !isExistingStream) {
          throw new Error(
            "Either prompt must be provided for new streams, or an existing stream must be resumable"
          );
        }

        const makeAgentStream = (): ReadableStream<string> => {
          return new ReadableStream({
            async start(controller) {
              try {
                const response = await fetch(
                  "http://localhost:8081/invocations",
                  {
                    method: "POST",
                    headers: {
                      "Content-Type": "application/json",
                    },
                    body: JSON.stringify({
                      input: {
                        prompt: input.prompt,
                        agentId: input.agentId,
                        projectId: input.projectId,
                        executionId: executionId,
                      },
                    }),
                  }
                );

                if (!response.ok) {
                  throw new Error(
                    `Agent service responded with status ${response.status}`
                  );
                }

                if (!response.body) {
                  throw new Error("No response body available");
                }

                const reader = response.body
                  .pipeThrough(new TextDecoderStream())
                  .getReader();

                while (true) {
                  const { done, value } = await reader.read();
                  if (done) break;
                  controller.enqueue(value);
                }

                controller.close();
              } catch (error) {
                controller.error(error);
              }
            },
          });
        };

        const streamId = `${input.projectId}-${executionId}`;

        console.log(
          isExistingStream
            ? `Resuming stream: ${streamId}`
            : `Creating new stream: ${streamId}`
        );

        const resumableStream = await streamContext.resumableStream(
          streamId,
          makeAgentStream,
          input.resumeAt
        );

        if (!resumableStream) {
          console.log(
            `Stream ${streamId} is already complete. No streaming needed.`
          );
          return;
        }

        const reader = resumableStream.getReader();

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const lines = value.split("\n").filter((line) => line.trim());
            for (const line of lines) {
              try {
                const parsed = JSON.parse(line);
                yield parsed;
              } catch (error) {
                console.warn("Failed to parse JSON line: %s", JSON.stringify(line));
              }
            }
          }
        } finally {
          reader.releaseLock();
        }
      } else {
        throw new Error(
          "executeOrchestrator is only available in development mode"
        );
      }
    } catch (error) {
      console.error("Error executing orchestrator:", error);
      throw new Error(
        `Failed to execute orchestrator: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  });

export const executeRouter = {
  executeThread,
  executeOrchestrator,
  testAgent,
};
