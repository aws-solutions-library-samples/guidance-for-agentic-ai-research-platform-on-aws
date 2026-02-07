import { Handler } from "aws-lambda";
import { SecretsManager } from "aws-sdk";
import { execFile } from "child_process";
import * as path from "path";

export const handler: Handler = async (event, _) => {
  // Fetch database secret from AWS Secrets Manager
  const secretsManager = new SecretsManager();
  const secretName = process.env.DATABASE_SECRET_NAME;

  if (!secretName) {
    throw new Error("DATABASE_SECRET_NAME environment variable is not set");
  }

  try {
    const secretResponse = await secretsManager
      .getSecretValue({ SecretId: secretName })
      .promise();
    const secretString = secretResponse.SecretString;

    if (!secretString) {
      throw new Error("Secret value is empty");
    }

    const secret = JSON.parse(secretString);
    process.env.DATABASE_URL = `postgresql://${secret.username}:${secret.password}@${secret.host}:${secret.port}/${secret.dbname}?schema=${process.env.DATABASE_SCHEMA}`;

    // Available commands are:
    //   deploy: create new database if absent and apply all migrations to the existing database.
    //   reset: delete existing database, create new one, and apply all migrations. NOT for production environment.
    // If you want to add commands, please refer to: https://www.prisma.io/docs/concepts/components/prisma-migrate
    const command: string = event.command ?? "deploy";

    let options: string[] = [];

    if (command == "reset") {
      // skip confirmation and code generation
      options = ["--force", "--skip-generate"];
    }

    // Currently we don't have any direct method to invoke prisma migration programmatically.
    // As a workaround, we spawn migration script as a child process and wait for its completion.
    // Please also refer to the following GitHub issue: https://github.com/prisma/prisma/issues/4703
    const exitCode = await new Promise((resolve, _) => {
      execFile(
        path.resolve("./node_modules/prisma/build/index.js"),
        ["migrate", command].concat(options),
        {
          env: { ...process.env }, // Ensure child process has access to environment variables
        },
        (error, stdout, stderr) => {
          console.log(stdout);
          if (error != null) {
            console.log(
              `prisma migrate ${command} exited with error ${error.message}`
            );
            resolve(error.code ?? 1);
          } else {
            resolve(0);
          }
        }
      );
    });

    if (exitCode != 0)
      throw Error(`command ${command} failed with exit code ${exitCode}`);
  } catch (e) {
    console.log(e);
    throw e;
  }
};
