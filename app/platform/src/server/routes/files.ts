import {
  BedrockAgentCoreClient,
  InvokeCodeInterpreterCommand,
} from "@aws-sdk/client-bedrock-agentcore";
import z from "zod";
import { requireAuth } from "../context";
import { withPrisma } from "@/lib/prisma";

export const listFiles = requireAuth
  .route({
    method: "GET",
    path: "/files/:threadId",
    tags: ["Files"],
    description:
      "List all files in the sandbox associated with the specified thread",
  })
  .input(
    z.object({
      threadId: z.string(),
      directoryPath: z.string().optional(),
    })
  )
  .handler(async ({ input, context }) => {
    return withPrisma(async (db) => {
      try {
        // Fetch the thread to get the sandboxId
        const thread = await db.thread.findUnique({
          where: {
            id: input.threadId,
          },
        });

        if (!thread) {
          throw new Error("Thread not found");
        }

        // Check if the user owns the thread
        if (thread.userId !== context.user.id) {
          throw new Error("You are not authorized to access this thread");
        }

        // Check if the thread has a sandboxId
        if (!thread.sandboxId || thread.sandboxId === "") {
          return {
            files: [],
            message: "No sandbox associated with this thread",
          };
        }

        // List files from the sandbox using AWS Bedrock Agent Runtime
        const client = new BedrockAgentCoreClient({ region: "us-east-1" });

        const command = new InvokeCodeInterpreterCommand({
          sessionId: thread.sandboxId,
          codeInterpreterIdentifier: "aws.codeinterpreter.v1",
          name: "listFiles",
          arguments: {
            directoryPath: input.directoryPath || "",
          },
        });

        const response = await client.send(command);

        if (response.stream) {
          for await (const event of response.stream) {
            if ("result" in event) {
              // Filter out dot files and folders
              const files = event.result?.content || [];
              const filteredFiles = Array.isArray(files)
                ? files.filter((file: any) => {
                    const name = file?.name || file?.fileName || "";
                    // Exclude files/folders that start with a dot
                    return !name.startsWith(".");
                  })
                : files;

              return {
                files: filteredFiles,
              };
            }
          }
        }
      } catch (error) {
        console.error("Error listing files:", error);
        throw new Error(
          `Failed to list files: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    });
  });

export const viewFile = requireAuth
  .route({
    method: "GET",
    path: "/files/:threadId/view",
    tags: ["Files"],
    description:
      "View the contents of a specific file in the sandbox associated with the specified thread",
  })
  .input(
    z.object({
      threadId: z.string(),
      filePath: z.string(),
    })
  )
  .handler(async ({ input, context }) => {
    return withPrisma(async (db) => {
      try {
        // Fetch the thread to get the sandboxId
        const thread = await db.thread.findUnique({
          where: {
            id: input.threadId,
          },
        });

        if (!thread) {
          throw new Error("Thread not found");
        }

        // Check if the user owns the thread
        if (thread.userId !== context.user.id) {
          throw new Error("You are not authorized to access this thread");
        }

        // Check if the thread has a sandboxId
        if (!thread.sandboxId || thread.sandboxId === "") {
          throw new Error("No sandbox associated with this thread");
        }

        // View file from the sandbox using AWS Bedrock Agent Runtime
        const client = new BedrockAgentCoreClient({ region: "us-east-1" });

        const command = new InvokeCodeInterpreterCommand({
          sessionId: thread.sandboxId,
          codeInterpreterIdentifier: "aws.codeinterpreter.v1",
          name: "readFiles",
          arguments: {
            paths: [input.filePath],
          },
        });

        const response = await client.send(command);

        if (response.stream) {
          for await (const event of response.stream) {
            if ("result" in event) {
              return {
                content: event.result?.content?.[0].resource || null,
                filePath: input.filePath,
              };
            }
          }
        }
      } catch (error) {
        console.error("Error viewing file:", error);
        throw new Error(
          `Failed to view file: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    });
  });

export const uploadFiles = requireAuth
  .route({
    method: "POST",
    path: "/files/:threadId/upload",
    tags: ["Files"],
    description:
      "Upload files to the sandbox associated with the specified thread",
  })
  .input(
    z.object({
      threadId: z.string(),
      files: z.array(
        z.object({
          content: z.string().describe("File content as text or base64"),
          name: z.string().describe("Original filename"),
          path: z.string().describe("Destination path in the sandbox"),
          isBase64: z.boolean().optional().describe("Whether content is base64 encoded (for binary files)"),
        })
      ),
    })
  )
  .handler(async ({ input, context }) => {
    return withPrisma(async (db) => {
      try {
        // Fetch the thread to get the sandboxId
        const thread = await db.thread.findUnique({
          where: {
            id: input.threadId,
          },
        });

        if (!thread) {
          throw new Error("Thread not found");
        }

        // Check if the user owns the thread
        if (thread.userId !== context.user.id) {
          throw new Error("You are not authorized to access this thread");
        }

        // Check if the thread has a sandboxId
        if (!thread.sandboxId || thread.sandboxId === "") {
          throw new Error("No sandbox associated with this thread");
        }

        // Prepare files for upload, decoding base64 for binary files
        const filesToCreate = input.files.map(({ content, path, isBase64 }) => {
          // If content is base64 encoded, decode it to a string representation
          // Note: For truly binary files, the sandbox API may need to handle the bytes differently
          const fileContent = isBase64 
            ? Buffer.from(content, "base64").toString("binary")
            : content;
          
          return {
            path,
            text: fileContent,
          };
        });

        // Upload files to the sandbox using AWS Bedrock Agent Runtime
        const client = new BedrockAgentCoreClient({ region: "us-east-1" });

        const command = new InvokeCodeInterpreterCommand({
          sessionId: thread.sandboxId,
          codeInterpreterIdentifier: "aws.codeinterpreter.v1",
          name: "writeFiles",
          arguments: {
            content: filesToCreate,
          },
        });

        const response = await client.send(command);

        if (response.stream) {
          for await (const event of response.stream) {
            if ("result" in event) {
              return {
                success: true,
                filesUploaded: filesToCreate.map((f) => f.path),
                result: event.result,
              };
            }
          }
        }

        throw new Error("No response from sandbox");
      } catch (error) {
        console.error("Error uploading files:", error);
        throw new Error(
          `Failed to upload files: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    });
  });

export const filesRouter = {
  listFiles,
  viewFile,
  uploadFiles,
};
