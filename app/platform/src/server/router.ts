import { agentsRouter } from "./routes/agents";
import { authRouter } from "./routes/auth";
import { dbRouter } from "./routes/db";
import { executeRouter } from "./routes/execute";
import { filesRouter } from "./routes/files";
import { messagesRouter } from "./routes/message";
import { projectRouter } from "./routes/project";
import { s3Router } from "./routes/s3";
import { sandboxRouter } from "./routes/sandbox";
import { teamsRouter } from "./routes/teams";
import { threadsRouter } from "./routes/thread";
import { usersRouter } from "./routes/users";

export const router = {
  auth: authRouter,
  users: usersRouter,
  agents: agentsRouter,
  teams: teamsRouter,
  threads: threadsRouter,
  messages: messagesRouter,
  projects: projectRouter,
  execute: executeRouter,
  sandbox: sandboxRouter,
  files: filesRouter,
  s3: s3Router,
  db: dbRouter,
};
