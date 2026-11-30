import { PrismaClient } from "@prisma/client";
import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import * as mariadb from "mariadb";

declare global {
  var prisma: PrismaClient | undefined;
}

function parseDbUrl(urlStr: string): mariadb.PoolConfig {
  try {
    const url = new URL(urlStr);
    let password = url.password;
    try {
      password = decodeURIComponent(url.password);
    } catch {
      password = url.password;
    }
    return {
      host: url.hostname || "localhost",
      port: url.port ? parseInt(url.port, 10) : 3306,
      user: decodeURIComponent(url.username || ""),
      password: password,
      database: url.pathname ? url.pathname.replace(/^\//, "") : undefined,
      connectTimeout: 10000,
      // Hostinger remote connections often require TLS; disabling strict verification works for testing
      ssl: { rejectUnauthorized: false },
    };
  } catch {
    return { host: "localhost", port: 3306, connectTimeout: 10000 };
  }
}

function createPrismaClient(): PrismaClient {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    return new PrismaClient();
  }
  try {
    const poolConfig = parseDbUrl(databaseUrl);
    const pool = mariadb.createPool(poolConfig);
    const adapter = new PrismaMariaDb(pool);
    return new PrismaClient({ adapter });
  } catch (error) {
    console.error("[db] Error creating Prisma MariaDB adapter:", error);
    const adapter = new PrismaMariaDb(databaseUrl);
    return new PrismaClient({ adapter });
  }
}

export const prisma = global.prisma || createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.prisma = prisma;
}


