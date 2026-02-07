import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding database...");

  // Create default agents
  const generalAgent = await prisma.agent.upsert({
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

  const dempsterShaferAgent = await prisma.agent.upsert({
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
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
