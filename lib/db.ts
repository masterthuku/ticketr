import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";

import { getEnv } from "@/lib/env";
import { PrismaClient } from "./generated/prisma/client";


const globalForDb = globalThis as unknown as { db?: PrismaClient };

export function getDb() {
  globalForDb.db ??= new PrismaClient({
    adapter: new PrismaPg({ connectionString: getEnv().DATABASE_URL, max: 5 }),
  });
  return globalForDb.db;
}