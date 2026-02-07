import { PrismaClient } from "@prisma/client";
import { Signer } from "@aws-sdk/rds-signer";

// Generate IAM authentication token for RDS
const generateIamAuthToken = async (): Promise<string> => {
  const { DB_HOST, DB_PORT } = process.env;

  if (!DB_HOST || !DB_PORT) {
    throw new Error("DB_HOST and DB_PORT are required for IAM authentication");
  }

  const signer = new Signer({
    hostname: DB_HOST,
    port: parseInt(DB_PORT, 10),
    username: "iam_user",
    region: process.env.AWS_REGION || "us-east-1",
  });

  return signer.getAuthToken();
};

// Construct database URL from individual environment variables in production
const getDatabaseUrl = async (): Promise<string> => {
  if (process.env.NODE_ENV === "production") {
    const { DB_HOST, DB_PORT, DB_NAME, DB_SCHEMA } = process.env;

    if (DB_HOST && DB_PORT && DB_NAME && DB_SCHEMA) {
      // Use IAM authentication
      const token = await generateIamAuthToken();
      const encodedToken = encodeURIComponent(token);

      return `postgresql://iam_user:${encodedToken}@${DB_HOST}:${DB_PORT}/${DB_NAME}?schema=${DB_SCHEMA}&sslmode=require`;
    }
  }

  // Fallback to DATABASE_URL for non-production
  if (!process.env.DATABASE_URL) {
    throw new Error("DATABASE_URL environment variable is required");
  }
  return process.env.DATABASE_URL;
};

// Create Prisma client with IAM authentication
const createPrismaClient = async (): Promise<PrismaClient> => {
  const url = await getDatabaseUrl();

  return new PrismaClient({
    datasources: {
      db: {
        url,
      },
    },
  });
};

// Release Prisma client connection
const releasePrismaClient = async (
  prismaClient: PrismaClient | undefined
): Promise<void> => {
  try {
    if (prismaClient) {
      await prismaClient.$disconnect();
    }
    console.info("withPrisma() RELEASED prismaClient");
  } catch (e) {
    console.error("withPrisma() FAILED TO RELEASE prismaClient", e);
    throw e;
  }
};

/**
 * Higher-order function to manage Prisma client lifecycle.
 * Automatically acquires and releases a PrismaClient for each operation.
 *
 * @example
 * const threads = await withPrisma(async (db) => {
 *   return db.thread.findMany({ where: { userId: user.id } });
 * });
 */
export async function withPrisma<T>(
  fn: (prisma: PrismaClient) => Promise<T>
): Promise<T> {
  console.info("withPrisma() ACQUIRING prismaClient");

  const prisma = await createPrismaClient();
  try {
    return await fn(prisma);
  } finally {
    await releasePrismaClient(prisma);
  }
}

export { createPrismaClient, releasePrismaClient };
