import z from "zod";
import { requireAuth } from "../context";
import { withPrisma } from "@/lib/prisma";

export const listTeams = requireAuth
  .route({
    method: "GET",
    path: "/teams",
    tags: ["Teams"],
    description:
      "List all teams - returns public teams if 'public' parameter is true, otherwise returns teams owned by the authenticated user",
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
        // Return all public teams
        return await db.team.findMany({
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
            teamAgents: {
              include: {
                agent: {
                  select: {
                    id: true,
                    name: true,
                    description: true,
                  },
                },
              },
            },
          },
        });
      }

      // Return all teams that belong to the user
      return await db.team.findMany({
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
          teamAgents: {
            include: {
              agent: {
                select: {
                  id: true,
                  name: true,
                  description: true,
                },
              },
            },
          },
        },
      });
    });
  });

export const createTeam = requireAuth
  .route({
    method: "POST",
    path: "/team",
    tags: ["Teams"],
    description:
      "Create a new team with the specified name, description, orchestrator prompt, and visibility settings",
  })
  .input(
    z.object({
      name: z.string(),
      description: z.string().optional(),
      orchestratorPrompt: z.string(),
      public: z.boolean().default(false),
      agentIds: z.array(z.string()).optional().default([]),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { agentIds, ...teamData } = input;

      const team = await db.team.create({
        data: {
          name: teamData.name,
          description: teamData.description,
          orchestratorPrompt: teamData.orchestratorPrompt,
          public: teamData.public,
          userId: user.id,
          teamAgents: {
            create: agentIds.map((agentId) => ({
              agentId,
            })),
          },
        },
        include: {
          teamAgents: {
            include: {
              agent: true,
            },
          },
        },
      });

      return team;
    });
  });

export const getTeam = requireAuth
  .route({
    method: "GET",
    path: "/team",
    tags: ["Teams"],
    description:
      "Retrieve a specific team by ID - only accessible by the team owner",
  })
  .input(
    z.object({
      id: z.string(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { id } = input;

      // Find the team
      const team = await db.team.findUnique({
        where: { id },
        include: {
          user: {
            select: {
              name: true,
              email: true,
            },
          },
          teamAgents: {
            include: {
              agent: {
                select: {
                  id: true,
                  name: true,
                  description: true,
                  config: true,
                },
              },
            },
          },
        },
      });

      // Check if team exists
      if (!team) {
        throw new Error("Team not found");
      }

      // Check if the user owns the team
      if (team.userId !== user.id) {
        throw new Error("You are not authorized to access this team");
      }

      return team;
    });
  });

export const deleteTeam = requireAuth
  .route({
    method: "DELETE",
    path: "/team",
    tags: ["Teams"],
    description:
      "Delete a team by ID - only the team owner can delete their own teams",
  })
  .input(
    z.object({
      id: z.string().uuid(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { id } = input;

      // Find the team
      const team = await db.team.findUnique({
        where: { id },
      });

      // Check if team exists
      if (!team) {
        throw new Error("Team not found");
      }

      // Check if the user owns the team
      if (team.userId !== user.id) {
        throw new Error("You are not authorized to delete this team");
      }

      // Delete the team (cascade will handle teamAgents)
      await db.team.delete({
        where: { id },
      });

      return { success: true, message: "Team deleted successfully" };
    });
  });

export const updateTeam = requireAuth
  .route({
    method: "PATCH",
    path: "/team",
    tags: ["Teams"],
    description:
      "Update a team's name, description, orchestrator prompt, or visibility settings - only the team owner can update their own teams",
  })
  .input(
    z.object({
      id: z.string(),
      name: z.string().optional(),
      description: z.string().optional(),
      orchestratorPrompt: z.string().optional(),
      public: z.boolean().optional(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { id, ...updateData } = input;

      // Find the team
      const team = await db.team.findUnique({
        where: { id },
      });

      // Check if team exists
      if (!team) {
        throw new Error("Team not found");
      }

      // Check if the user owns the team
      if (team.userId !== user.id) {
        throw new Error("You are not authorized to update this team");
      }

      // Update the team
      const updatedTeam = await db.team.update({
        where: { id },
        data: updateData,
        include: {
          teamAgents: {
            include: {
              agent: true,
            },
          },
        },
      });

      return updatedTeam;
    });
  });

export const addAgentToTeam = requireAuth
  .route({
    method: "POST",
    path: "/team/add-agent",
    tags: ["Teams"],
    description: "Add an agent to a team",
  })
  .input(
    z.object({
      teamId: z.string(),
      agentId: z.string(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { teamId, agentId } = input;

      // Find the team
      const team = await db.team.findUnique({
        where: { id: teamId },
      });

      // Check if team exists
      if (!team) {
        throw new Error("Team not found");
      }

      // Check if the user owns the team
      if (team.userId !== user.id) {
        throw new Error("You are not authorized to modify this team");
      }

      // Check if the agent exists
      const agent = await db.agent.findUnique({
        where: { id: agentId },
      });

      if (!agent) {
        throw new Error("Agent not found");
      }

      // Add the agent to the team
      const teamAgent = await db.teamAgent.create({
        data: {
          teamId,
          agentId,
        },
        include: {
          agent: true,
        },
      });

      return teamAgent;
    });
  });

export const removeAgentFromTeam = requireAuth
  .route({
    method: "DELETE",
    path: "/team/remove-agent",
    tags: ["Teams"],
    description: "Remove an agent from a team",
  })
  .input(
    z.object({
      teamId: z.string(),
      agentId: z.string(),
    })
  )
  .handler(async ({ input, context: { user } }) => {
    return withPrisma(async (db) => {
      const { teamId, agentId } = input;

      // Find the team
      const team = await db.team.findUnique({
        where: { id: teamId },
      });

      // Check if team exists
      if (!team) {
        throw new Error("Team not found");
      }

      // Check if the user owns the team
      if (team.userId !== user.id) {
        throw new Error("You are not authorized to modify this team");
      }

      // Remove the agent from the team
      await db.teamAgent.deleteMany({
        where: {
          teamId,
          agentId,
        },
      });

      return { success: true, message: "Agent removed from team successfully" };
    });
  });

export const teamsRouter = {
  getTeam,
  deleteTeam,
  updateTeam,
  listTeams,
  createTeam,
  addAgentToTeam,
  removeAgentFromTeam,
};
