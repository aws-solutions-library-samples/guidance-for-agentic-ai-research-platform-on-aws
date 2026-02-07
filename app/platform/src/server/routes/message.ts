import type { ContentBlock, Message } from "@/hooks/use-chat";
import z from "zod";
import { requireAuth } from "../context";
import { withPrisma } from "@/lib/prisma";

// Database content types
type DBTextContent = { text: string };
type DBReasoningContent = { reasoning: string };
type DBToolContent = {
  tool_use: {
    name: string;
    input: any;
    output: string;
  };
};
type DBPlatformContent = {
  accumulated_usage: {
    inputTokens: number;
    outputTokens: number;
    totalTokens: number;
    cacheReadInputTokens: number;
    cacheWriteInputTokens: number;
  };
  total_time: number;
};

type DBMessage = {
  id: string;
  role: string;
  content:
    | DBTextContent
    | DBReasoningContent
    | DBToolContent
    | DBPlatformContent;
  metadata?: {
    duration?: number;
    executionId?: string;
    agentName?: string;
    model?: string;
    [key: string]: any;
  };
  createdAt: Date;
};

/**
 * Transform database messages to UI-compatible format
 */
function transformDBToUI(dbMessages: DBMessage[]): Message[] {
  const uiMessages: Message[] = [];

  for (const dbMsg of dbMessages) {
    const contentBlocks: ContentBlock[] = [];
    const content = dbMsg.content;

    // Text content
    if ("text" in content) {
      contentBlocks.push({
        type: "text",
        text: content.text,
      });
    }
    // Reasoning content
    else if ("reasoning" in content) {
      contentBlocks.push({
        type: "reasoning",
        text: content.reasoning,
        duration: dbMsg.metadata?.duration
          ? Math.ceil(dbMsg.metadata.duration)
          : undefined,
      });
    }
    // Tool use content
    else if ("tool_use" in content) {
      contentBlocks.push({
        type: "tool",
        toolName: content.tool_use.name,
        toolCallId: dbMsg.id, // Use database message ID as tool call ID
        input: content.tool_use.input,
        output: content.tool_use.output,
        status: "completed",
      });
    }
    // Platform metrics content
    else if ("accumulated_usage" in content) {
      const platformContent = content as DBPlatformContent;
      contentBlocks.push({
        type: "platform",
        metrics: {
          inputTokens: platformContent.accumulated_usage.inputTokens,
          outputTokens: platformContent.accumulated_usage.outputTokens,
          totalTokens: platformContent.accumulated_usage.totalTokens,
          cacheReadInputTokens:
            platformContent.accumulated_usage.cacheReadInputTokens,
          cacheWriteInputTokens:
            platformContent.accumulated_usage.cacheWriteInputTokens,
          totalTime: platformContent.total_time,
        },
      });
    }

    // Add message to UI messages array
    if (contentBlocks.length > 0) {
      uiMessages.push({
        id: dbMsg.id,
        role: dbMsg.role as "user" | "assistant" | "platform",
        content: contentBlocks,
        metadata: dbMsg.metadata, // Include metadata (executionId, etc.)
      });
    }
  }

  return uiMessages;
}

export const getThreadMessages = requireAuth
  .route({
    method: "GET",
    path: "/thread/:threadId/messages",
    tags: ["Messages"],
  })
  .input(
    z.object({
      threadId: z.string(),
    })
  )
  .handler(async ({ context, input }) => {
    return withPrisma(async (db) => {
      // First verify the thread exists and user has access
      const thread = await db.thread.findUnique({
        where: {
          id: input.threadId,
        },
      });

      if (!thread) {
        throw new Error("Thread not found");
      }

      if (thread.userId !== context.user.id) {
        throw new Error("You are not authorized to access this thread");
      }

      // Fetch messages for the thread
      const dbMessages = await db.message.findMany({
        where: {
          threadId: input.threadId,
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      // Parse and transform messages
      const parsedMessages: DBMessage[] = dbMessages.map((msg: any) => ({
        id: msg.id,
        role: msg.role,
        content:
          typeof msg.content === "string"
            ? JSON.parse(msg.content)
            : msg.content,
        metadata:
          typeof msg.metadata === "string"
            ? JSON.parse(msg.metadata)
            : msg.metadata,
        createdAt: msg.createdAt,
      }));

      const uiMessages = transformDBToUI(parsedMessages);

      return uiMessages;
    });
  });

export const messagesRouter = {
  getThreadMessages,
};
