import { v4 as uuidv4 } from "uuid";
import z from "zod";
import { requireAuth } from "../context";
import { withPrisma } from "@/lib/prisma";

export const listAgents = requireAuth
  .route({
    method: "GET",
    path: "/agents",
    tags: ["Agents"],
    description:
      "List all agents - returns public agents if 'public' parameter is true, otherwise returns agents owned by the authenticated user",
  })
  .input(
    z.object({
      public: z.boolean().default(false),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { public: isPublic } = input;

      if (isPublic) {
        // Return all public agents
        return await db.agent.findMany({
          where: {
            public: true,
          },
          include: {
            user: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        });
      }

      // Return all agents that belong to the user
      return await db.agent.findMany({
        where: {
          userId: user.id,
        },
        include: {
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      });
    });
  });

export const createAgent = requireAuth
  .route({
    method: "POST",
    path: "/agent",
    tags: ["Agents"],
    description:
      "Create a new agent with the specified name, description, configuration, and visibility settings",
  })
  .input(
    z.object({
      name: z.string(),
      description: z.string().optional(),
      config: z.any(),
      public: z.boolean().default(false),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const agent = await db.agent.create({
        data: {
          id: uuidv4(),
          name: input.name,
          description: input.description,
          public: input.public,
          config: input.config,
          userId: user.id,
        },
      });

      return agent;
    });
  });

export const getAgent = requireAuth
  .route({
    method: "GET",
    path: "/agent",
    tags: ["Agents"],
    description:
      "Retrieve a specific agent by ID - only accessible by the agent owner",
  })
  .input(
    z.object({
      id: z.string(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { id } = input;

      // Find the agent
      const agent = await db.agent.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              name: true,
              email: true,
            },
          },
        },
      });

      // Check if agent exists
      if (!agent) {
        throw new Error("Agent not found");
      }

      // Check if the user owns the agent
      if (agent.userId !== user.id) {
        throw new Error("You are not authorized to access this agent");
      }

      return agent;
    });
  });

export const deleteAgent = requireAuth
  .route({
    method: "DELETE",
    path: "/agent",
    tags: ["Agents"],
    description:
      "Delete an agent by ID - only the agent owner can delete their own agents",
  })
  .input(
    z.object({
      id: z.string().uuid(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { id } = input;

      // Find the agent
      const agent = await db.agent.findUnique({
        where: { id },
      });

      // Check if agent exists
      if (!agent) {
        throw new Error("Agent not found");
      }

      // Check if the user owns the agent
      if (agent.userId !== user.id) {
        throw new Error("You are not authorized to delete this agent");
      }

      // Delete the agent
      await db.agent.delete({
        where: { id },
      });

      return { success: true, message: "Agent deleted successfully" };
    });
  });

export const updateAgent = requireAuth
  .route({
    method: "PATCH",
    path: "/agent",
    tags: ["Agents"],
    description:
      "Update an agent's name, description, configuration, or visibility settings - only the agent owner can update their own agents",
  })
  .input(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      description: z.string().optional(),
      config: z.any().optional(),
      public: z.boolean().optional(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { id, ...updateData } = input;

      // Find the agent
      const agent = await db.agent.findUnique({
        where: { id },
      });

      // Check if agent exists
      if (!agent) {
        throw new Error("Agent not found");
      }

      // Check if the user owns the agent
      if (agent.userId !== user.id) {
        throw new Error("You are not authorized to update this agent");
      }

      // Update the agent
      const updatedAgent = await db.agent.update({
        where: { id },
        data: updateData,
      });

      return updatedAgent;
    });
  });

export const agentsRouter = {
  getAgent,
  deleteAgent,
  updateAgent,
  listAgents,
  createAgent,
};
