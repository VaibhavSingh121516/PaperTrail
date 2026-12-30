import { PrismaClient } from "@prisma/client";
import { postgresUrl } from "./database-url";

const state = globalThis as typeof globalThis & { paperTrailDb?: PrismaClient };

export function database() {
  const url = postgresUrl.parse(process.env.DATABASE_URL);
  return (state.paperTrailDb ??= new PrismaClient({ datasourceUrl: url }));
}
