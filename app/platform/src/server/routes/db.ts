import { requireAuth } from "../context";
import { withPrisma } from "@/lib/prisma";

export const seedDatabase = requireAuth
  .route({
    method: "POST",
    path: "/db/seed",
    tags: ["Database"],
    description:
      "Seed the database with default agents - upserts default agents if they don't exist",
  })
  .handler(async () => {
    return withPrisma(async (db) => {
      try {
        console.log("Seeding database...");

        // Create default agents
        const generalAgent = await db.agent.upsert({
          where: { id: "general-agent" },
          update: {},
          create: {
            id: "general-agent",
            name: "General Agent",
            description:
              "A versatile AI agent with comprehensive capabilities including web search, file system access, compute resources, and browser automation for research and task completion.",
            public: true,
            config: {
              tools: [
                "web_search",
                "read_file",
                "write_file",
                "list_directory",
                "execute_command",
                "browser",
              ],
              systemPrompt:
                "You are a helpful AI assistant with access to various tools.",
            },
          },
        });

        const dempsterShaferAgent = await db.agent.upsert({
          where: { id: "dempster-shafer-agent" },
          update: {},
          create: {
            id: "dempster-shafer-agent",
            name: "Dempster Shafer Agent",
            description:
              "A specialized research agent using the dempster-shafer research approach.",
            public: true,
            config: {
              tools: [
                "web_search",
                "read_file",
                "write_file",
                "list_directory",
                "execute_command",
                "browser",
              ],
              systemPrompt:
                "You are a research agent using the Dempster-Shafer theory.",
            },
          },
        });

        console.log("Default agents created:", {
          generalAgent,
          dempsterShaferAgent,
        });

        return {
          success: true,
          message: "Database seeded successfully",
          agents: {
            generalAgent,
            dempsterShaferAgent,
          },
        };
      } catch (error) {
        console.error("Error seeding database:", error);
        throw new Error(
          `Failed to seed database: ${
            error instanceof Error ? error.message : String(error)
          }`
        );
      }
    });
  });

export const dbRouter = {
  seedDatabase,
};
