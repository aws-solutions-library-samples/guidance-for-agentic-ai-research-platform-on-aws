import type { ContentBlock, Message } from "@/hooks/use-chat";
import { v4 } from "uuid";
import z from "zod";
import { requireAuth } from "../context";
import { withPrisma } from "@/lib/prisma";

export const listProjects = requireAuth
  .route({
    method: "GET",
    path: "/projects",
    tags: ["Projects"],
    description:
      "List all projects owned by the authenticated user with their tasks and plans",
  })
  .handler(async ({ context: { user } }) => {
    return withPrisma(async (db) => {
      return await db.project.findMany({
        where: {
          userId: user.id,
        },
        include: {
          tasks: {
            orderBy: {
              createdAt: "asc",
            },
          },
          Team: {
            include: {
              teamAgents: {
                include: {
                  agent: true,
                },
              },
            },
          },
        },
        orderBy: {
          updatedAt: "desc",
        },
      });
    });
  });

export const getProject = requireAuth
  .route({
    method: "GET",
    path: "/project",
    tags: ["Projects"],
    description:
      "Retrieve a specific project by ID with all tasks and plan - only accessible by the project owner",
  })
  .input(
    z.object({
      id: z.string(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { id } = input;

      // Find the project with all tasks
      const project = await db.project.findUnique({
        where: { id },
        include: {
          tasks: {
            orderBy: {
              createdAt: "asc",
            },
          },
          User: {
            select: {
              name: true,
              email: true,
            },
          },
          Team: {
            include: {
              teamAgents: {
                include: {
                  agent: true,
                },
              },
            },
          },
        },
      });

      // Check if project exists
      if (!project) {
        throw new Error("Project not found");
      }

      // Check if the user owns the project
      if (project.userId !== user.id) {
        throw new Error("You are not authorized to access this project");
      }

      return project;
    });
  });

export const createProject = requireAuth
  .route({
    method: "POST",
    path: "/project",
    tags: ["Projects"],
    description:
      "Create a new project with the specified name, description, optional plan, and optional team association",
  })
  .input(
    z.object({
      name: z.string(),
      description: z.string(),
      plan: z.string().optional(),
      teamId: z.string().optional(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      // If teamId is provided, verify the team exists and user has access to it
      if (input.teamId) {
        const team = await db.team.findUnique({
          where: { id: input.teamId },
        });

        if (!team) {
          throw new Error("Team not found");
        }

        if (team.userId !== user.id) {
          throw new Error("You are not authorized to use this team");
        }
      }

      const project = await db.project.create({
        data: {
          id: v4(),
          name: input.name,
          description: input.description,
          plan: input.plan,
          userId: user.id,
          teamId: input.teamId,
        },
        include: {
          tasks: true,
          Team: {
            include: {
              teamAgents: {
                include: {
                  agent: true,
                },
              },
            },
          },
        },
      });

      return project;
    });
  });

export const updateProject = requireAuth
  .route({
    method: "PATCH",
    path: "/project",
    tags: ["Projects"],
    description:
      "Update a project's name, description, plan, or team association - only the project owner can update their own projects",
  })
  .input(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      description: z.string().optional(),
      plan: z.string().optional(),
      teamId: z.string().optional().nullable(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { id, ...updateData } = input;

      // Find the project
      const project = await db.project.findUnique({
        where: { id },
      });

      // Check if project exists
      if (!project) {
        throw new Error("Project not found");
      }

      // Check if the user owns the project
      if (project.userId !== user.id) {
        throw new Error("You are not authorized to update this project");
      }

      // If teamId is being updated and not null, verify the team exists and user has access
      if (updateData.teamId !== undefined && updateData.teamId !== null) {
        const team = await db.team.findUnique({
          where: { id: updateData.teamId },
        });

        if (!team) {
          throw new Error("Team not found");
        }

        if (team.userId !== user.id) {
          throw new Error("You are not authorized to use this team");
        }
      }

      // Update the project
      const updatedProject = await db.project.update({
        where: { id },
        data: updateData,
        include: {
          tasks: {
            orderBy: {
              createdAt: "asc",
            },
          },
          Team: {
            include: {
              teamAgents: {
                include: {
                  agent: true,
                },
              },
            },
          },
        },
      });

      return updatedProject;
    });
  });

export const deleteProject = requireAuth
  .route({
    method: "DELETE",
    path: "/project",
    tags: ["Projects"],
    description:
      "Delete a project by ID - only the project owner can delete their own projects. All associated tasks will be deleted.",
  })
  .input(
    z.object({
      id: z.string(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { id } = input;

      // Find the project
      const project = await db.project.findUnique({
        where: { id },
      });

      // Check if project exists
      if (!project) {
        throw new Error("Project not found");
      }

      // Check if the user owns the project
      if (project.userId !== user.id) {
        throw new Error("You are not authorized to delete this project");
      }

      // Delete the project (cascade will handle tasks)
      await db.project.delete({
        where: { id },
      });

      return { success: true, message: "Project deleted successfully" };
    });
  });

export const deleteTask = requireAuth
  .route({
    method: "DELETE",
    path: "/project/task",
    tags: ["Projects"],
    description:
      "Delete a task by ID - only the project owner can delete tasks from their projects",
  })
  .input(
    z.object({
      id: z.string(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { id } = input;

      // Find the task
      const task = await db.task.findUnique({
        where: { id },
        include: {
          project: true,
        },
      });

      // Check if task exists
      if (!task) {
        throw new Error("Task not found");
      }

      // Check if the user owns the project
      if (task.project.userId !== user.id) {
        throw new Error("You are not authorized to delete this task");
      }

      // Delete the task
      await db.task.delete({
        where: { id },
      });

      return { success: true, message: "Task deleted successfully" };
    });
  });

// Database content types for project messages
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

type DBProjectMessage = {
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
 * Transform database project messages to UI-compatible format
 */
function transformDBToUI(dbMessages: DBProjectMessage[]): Message[] {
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

export const getProjectMessages = requireAuth
  .route({
    method: "GET",
    path: "/project/:projectId/messages",
    tags: ["Projects"],
    description: "Get all messages for a specific project",
  })
  .input(
    z.object({
      projectId: z.string(),
    })
  )
  .handler(async ({ context, input }) => {
    return withPrisma(async (db) => {
      // First verify the project exists and user has access
      const project = await db.project.findUnique({
        where: {
          id: input.projectId,
        },
      });

      if (!project) {
        throw new Error("Project not found");
      }

      if (project.userId !== context.user.id) {
        throw new Error("You are not authorized to access this project");
      }

      // Fetch messages for the project
      const dbMessages = await db.projectMessages.findMany({
        where: {
          projectId: input.projectId,
        },
        orderBy: {
          createdAt: "asc",
        },
      });

      // Parse and transform messages
      const parsedMessages: DBProjectMessage[] = dbMessages.map((msg: any) => ({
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

export const projectRouter = {
  getProject,
  deleteProject,
  updateProject,
  listProjects,
  createProject,
  deleteTask,
  getProjectMessages,
};
