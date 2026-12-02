import { PrismaPg } from "@prisma/adapter-pg";

import { env } from "@/env";
import { PrismaClient } from "@/generated/prisma/client";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export function createPrismaClient(connectionString: string) {
  return new PrismaClient({
    // The Prisma Postgres Free plan allows 10 pooled connections in all, and
    // pg would open up to 10 per serverless instance
    adapter: new PrismaPg({ connectionString, max: 3 }),
    log:
      env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"],
  });
}

export const db =
  globalForPrisma.prisma ?? createPrismaClient(env.DATABASE_URL_POOLED ?? env.DATABASE_URL);

if (env.NODE_ENV !== "production") globalForPrisma.prisma = db;
