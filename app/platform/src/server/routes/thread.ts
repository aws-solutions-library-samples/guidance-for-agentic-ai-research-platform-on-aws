import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import {
  BedrockAgentCoreClient,
  InvokeAgentRuntimeCommand,
  StartCodeInterpreterSessionCommand,
} from "@aws-sdk/client-bedrock-agentcore";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { generateText } from "ai";
import z from "zod";
import { requireAuth } from "../context";
import { streamContext } from "../lib/resumable-stream-context";
import { withPrisma } from "@/lib/prisma";

export const createSandbox = async () => {
  try {
    const client = new BedrockAgentCoreClient({ region: "us-east-1" });

    const expirationTime = new Date(Date.now() + 28800 * 1000);

    const command = new StartCodeInterpreterSessionCommand({
      codeInterpreterIdentifier: "aws.codeinterpreter.v1",
      sessionTimeoutSeconds: 28800,
    });

    const response = await client.send(command);

    return {
      sessionId: response.sessionId || "",
      expirationTime: expirationTime,
    };
  } catch (error) {
    console.error("Error creating sandbox:", error);
    // Return empty sandbox info if creation fails
    // This allows thread creation to proceed even if sandbox fails
    return {
      sessionId: "",
      expirationTime: new Date(Date.now() + 28800 * 1000),
    };
  }
};

/**
 * Initiates stream execution in the background without waiting for completion
 * Works for both development and production environments
 */
const initiateStreamExecution = async (
  threadId: string,
  prompt: string,
  userId: string,
  agentId?: string,
  taskId?: string
) => {
  try {
    const executionId = `exec-${Date.now()}-${Math.random()
      .toString(36)
      .substr(2, 9)}`;
    console.log(
      `Initiating background stream execution for thread ${threadId} with executionId: ${executionId}${
        taskId ? `, taskId: ${taskId}` : ""
      }`
    );

    if (process.env.NODE_ENV === "development") {
      // Development: Create stream factory for local agent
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
                      prompt: prompt,
                      threadId: threadId,
                      executionId: executionId,
                      agentId: agentId,
                      taskId: taskId,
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

      // Start the stream in background using resumable stream context
      // Use threadId-executionId as streamId for consistency and isolation
      const resumableStream = await streamContext.resumableStream(
        `${threadId}-${executionId}`,
        makeAgentStream,
        undefined
      );

      // Consume the stream in background without waiting
      if (resumableStream) {
        const reader = resumableStream.getReader();
        (async () => {
          try {
            while (true) {
              const { done } = await reader.read();
              if (done) break;
            }
          } catch (error) {
            console.error("Error consuming background stream:", error);
          } finally {
            reader.releaseLock();
          }
        })();
      }
    } else {
      // Production: Create stream factory for AWS Bedrock Agent

      // Get agent runtime ARN from environment variable
      const agentRuntimeArn = process.env.BASE_AGENT_ARN as string;

      // Create a stream factory function that invokes the AWS Bedrock Agent
      // This will only be called for NEW streams, not for resumes
      const makeAgentStream = (): ReadableStream<string> => {
        return new ReadableStream({
          async start(controller) {
            try {
              console.log("[Production Stream] Starting agent stream...");

              // Prepare the payload for the agent
              const payload = JSON.stringify({
                input: {
                  prompt: prompt,
                  threadId: threadId,
                  agentId: agentId,
                  executionId: executionId, // Pass executionId to agent
                  taskId: taskId,
                },
              });

              console.log("[Production Stream] Payload:", payload);

              // Invoke the agent
              const client = new BedrockAgentCoreClient({
                region: "us-east-1",
              });
              const command = new InvokeAgentRuntimeCommand({
                agentRuntimeArn: agentRuntimeArn,
                runtimeSessionId: `${threadId}-${userId}`,
                payload: new TextEncoder().encode(payload),
                contentType: "application/json",
              });

              const response = await client.send(command);
              const streamingBody = response.response;

              if (!streamingBody) {
                throw new Error("No response body available");
              }

              for await (const chunk of streamingBody as AsyncIterable<Uint8Array>) {
                if (chunk) {
                  const decodedChunk = new TextDecoder().decode(chunk);
                  controller.enqueue(decodedChunk);
                }
              }

              controller.close();
            } catch (error) {
              controller.error(error);
            }
          },
        });
      };

      // Start the stream in background using resumable stream context
      // Use threadId-executionId as streamId for consistency and isolation
      const resumableStream = await streamContext.resumableStream(
        `${threadId}-${executionId}`,
        makeAgentStream,
        undefined
      );

      // Consume the stream in background without waiting
      if (resumableStream) {
        const reader = resumableStream.getReader();
        (async () => {
          try {
            while (true) {
              const { done } = await reader.read();
              if (done) break;
            }
          } catch (error) {
            console.error("Error consuming background stream:", error);
          } finally {
            reader.releaseLock();
          }
        })();
      }
    }

    console.log(`Background stream execution initiated for thread ${threadId}`);
  } catch (error) {
    console.error("Error initiating stream execution:", error);
    // Don't throw - this is a background operation
  }
};

export const createThread = requireAuth
  .route({
    method: "POST",
    path: "/thread",
    tags: ["Threads"],
  })
  .input(
    z.object({
      query: z.string(),
    })
  )
  .handler(async ({ context, input }) => {
    return withPrisma(async (db) => {
      try {
        const bedrock = createAmazonBedrock({
          region: "us-east-1",
          credentialProvider: fromNodeProviderChain(),
        });

        const sandbox = await createSandbox();

        // Create the thread in the database
        const thread = await db.thread.create({
          data: {
            name: input.query.trim(),
            query: input.query,
            user: {
              connect: {
                id: context.user.id,
              },
            },
            sandboxId: sandbox.sessionId,
            sandboxExpiry: sandbox.expirationTime,
          },
        });

        return thread;
      } catch (e) {
        console.log(e);
        throw e;
      }
    });
  });

export const createThreadAndExecute = requireAuth
  .route({
    method: "POST",
    path: "/thread/execute",
    tags: ["Threads"],
  })
  .input(
    z.object({
      query: z.string(),
      agentId: z.string().optional(),
    })
  )
  .handler(async ({ context, input }) => {
    return withPrisma(async (db) => {
      try {
        const bedrock = createAmazonBedrock({
          region: "us-east-1",
          credentialProvider: fromNodeProviderChain(),
        });

        // Generate a 5-word summary of the query using Anthropic
        const { text } = await generateText({
          model: bedrock("global.anthropic.claude-sonnet-4-5-20250929-v1:0"),
          prompt: `Generate a short 5-word title for this query: "${input.query}". Only respond with the 3-7-word title, nothing else.`,
        });

        const sandbox = await createSandbox();

        // Create the thread in the database
        const thread = await db.thread.create({
          data: {
            name: text.trim(),
            query: input.query,
            user: {
              connect: {
                id: context.user.id,
              },
            },
            sandboxId: sandbox.sessionId,
            sandboxExpiry: sandbox.expirationTime,
          },
        });

        // Initiate stream execution in the background without waiting
        // This will start processing the query immediately after thread creation
        initiateStreamExecution(
          thread.id,
          input.query,
          context.user.id,
          input.agentId
        );

        return thread;
      } catch (e) {
        console.log(e);
        throw e;
      }
    });
  });

export const createThreadAndExecuteProject = requireAuth
  .route({
    method: "POST",
    path: "/thread/execute-project",
    tags: ["Threads"],
  })
  .input(
    z.object({
      title: z.string(),
      prompt: z.string(),
      projectId: z.string(),
      taskId: z.string(),
      agentId: z.string().optional(),
    })
  )
  .handler(async ({ context, input }) => {
    return withPrisma(async (db) => {
      try {
        console.log("Creating thread for project task:", {
          title: input.title,
          projectId: input.projectId,
          taskId: input.taskId,
          agentId: input.agentId,
          userId: context.user.id,
        });

        const sandbox = await createSandbox();
        console.log("Sandbox created:", sandbox.sessionId);

        // Create the thread in the database with hidden flag
        const thread = await db.thread.create({
          data: {
            name: input.title,
            query: input.prompt,
            hidden: true,
            user: {
              connect: {
                id: context.user.id,
              },
            },
            sandboxId: sandbox.sessionId,
            sandboxExpiry: sandbox.expirationTime,
          },
        });

        console.log("Thread created:", thread.id);

        // Update the task status to RUNNING and link it to the thread
        await db.task.update({
          where: { id: input.taskId },
          data: {
            status: "RUNNING",
            threadId: thread.id,
          },
        });

        console.log("Task updated to RUNNING status");

        // Initiate stream execution in the background without waiting
        // This will start processing the query immediately after thread creation
        initiateStreamExecution(
          thread.id,
          input.prompt,
          context.user.id,
          input.agentId,
          input.taskId
        );

        return thread;
      } catch (e) {
        console.error("Error in createThreadAndExecuteProject:", e);
        throw e;
      }
    });
  });

export const getThread = requireAuth
  .route({
    method: "GET",
    path: "/thread/:id",
    tags: ["Threads"],
  })
  .input(
    z.object({
      id: z.string(),
    })
  )
  .handler(async ({ context, input }) => {
    return withPrisma(async (db) => {
      const thread = await db.thread.findUnique({
        where: {
          id: input.id,
        },
      });

      if (!thread) {
        throw new Error("Thread not found");
      }

      // Check if the user owns the thread
      if (thread.userId !== context.user.id) {
        throw new Error("You are not authorized to access this thread");
      }

      return thread;
    });
  });

export const getThreads = requireAuth
  .route({
    method: "GET",
    path: "/threads",
    tags: ["Threads"],
  })
  .handler(async ({ context }) => {
    return withPrisma(async (db) => {
      try {
        const threads = await db.thread.findMany({
          where: {
            userId: context.user.id,
            hidden: false,
          },
          orderBy: {
            createdAt: "desc",
          },
        });
        return threads;
      } catch (e) {
        console.error("ERROR: failed to load threads", e);
        return [];
      }
    });
  });

export const updateThread = requireAuth
  .route({
    method: "PATCH",
    path: "/thread/:id",
    tags: ["Threads"],
  })
  .input(
    z.object({
      id: z.string(),
      name: z.string().min(1, "Thread name cannot be empty"),
    })
  )
  .handler(async ({ context, input }) => {
    return withPrisma(async (db) => {
      // First, check if the thread exists and belongs to the user
      const existingThread = await db.thread.findUnique({
        where: {
          id: input.id,
        },
      });

      if (!existingThread) {
        throw new Error("Thread not found");
      }

      // Check if the user owns the thread
      if (existingThread.userId !== context.user.id) {
        throw new Error("You are not authorized to update this thread");
      }

      // Update the thread name
      const updatedThread = await db.thread.update({
        where: {
          id: input.id,
        },
        data: {
          name: input.name.trim(),
        },
      });

      return updatedThread;
    });
  });

export const deleteThread = requireAuth
  .route({
    method: "DELETE",
    path: "/thread/:id",
    tags: ["Threads"],
  })
  .input(
    z.object({
      id: z.string(),
    })
  )
  .handler(async ({ context, input }) => {
    return withPrisma(async (db) => {
      try {
        // First, check if the thread exists and belongs to the user
        const existingThread = await db.thread.findUnique({
          where: {
            id: input.id,
          },
        });

        if (!existingThread) {
          throw new Error("Thread not found");
        }

        // Check if the user owns the thread
        if (existingThread.userId !== context.user.id) {
          throw new Error("You are not authorized to delete this thread");
        }

        // Delete the thread
        await db.thread.delete({
          where: {
            id: input.id,
          },
        });

        return {
          success: true,
          message: "Thread deleted successfully",
          deletedThreadId: input.id,
        };
      } catch (error) {
        console.error("Error deleting thread:", error);
        throw new Error(
          `Failed to delete thread: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    });
  });

export const threadsRouter = {
  createThread,
  createThreadAndExecute,
  createThreadAndExecuteProject,
  getThread,
  getThreads,
  updateThread,
  deleteThread,
};
