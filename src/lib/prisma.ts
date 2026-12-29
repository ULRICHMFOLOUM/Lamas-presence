import path from "path";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaBetterSqlite3 } from "@prisma/adapter-better-sqlite3";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

function resolveSqliteUrl(): string {
  const envUrl = process.env.DATABASE_URL || "file:./dev.db";
  if (!envUrl.startsWith("file:")) return envUrl;
  const rel = envUrl.slice(5);
  if (path.isAbsolute(rel)) return envUrl;
  return `file:${path.resolve(/*turbopackIgnore: true*/ process.cwd(), rel)}`;
}

function createPrismaClient(): PrismaClient {
  const adapter = new PrismaBetterSqlite3({
    url: resolveSqliteUrl(),
  });
  return new PrismaClient({ adapter });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
