/**
 * build.mjs — environment-aware build orchestrator for Sawera Collection
 *
 * LOCAL / CI (default):
 *   prisma generate && next build
 *
 * PRODUCTION (RUN_DB_MIGRATIONS=true):
 *   node scripts/ensure-prisma-baseline.mjs
 *   prisma migrate deploy
 *   prisma generate
 *   next build
 *
 * A non-zero exit from any step aborts the whole build immediately.
 */

import { spawnSync } from "node:child_process";
import { rmSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  // Determine whether to run migrations. Default to false unless explicitly enabled and DB reachable.
  let runMigrations = false;
  if (process.env.RUN_DB_MIGRATIONS === "true") {
    try {
      const mariadb = require('mariadb');
      const url = new URL(process.env.DATABASE_URL);
      const pool = mariadb.createPool({
        host: url.hostname,
        port: url.port ? parseInt(url.port) : 3306,
        user: decodeURIComponent(url.username),
        password: decodeURIComponent(url.password),
        database: url.pathname.replace(/^\//, ''),
        connectionTimeout: 5000,
      });
      // Attempt a quick connection test
      const conn = await pool.getConnection();
      conn.release();
      // If we get here, DB is reachable
      runMigrations = true;
      await pool.end();
    } catch (e) {
      console.warn('[build] Skipping DB migrations: unable to connect to database –', e.message);
      runMigrations = false;
    }
  }


  // On Windows npm scripts expose .cmd wrappers; on POSIX use the bare name.
  const npx = process.platform === "win32" ? "npx.cmd" : "npx";
  const node = process.execPath; // same node binary that is running this script

  // Wipe stale .next output so a previously interrupted build can never leave
  // behind partial manifests (e.g. pages-manifest.json ENOENT errors).
  const nextDir = path.resolve(__dirname, "..", ".next");
  if (existsSync(nextDir)) {
    process.stdout.write("[build] Removing stale .next directory…\n");
    rmSync(nextDir, { recursive: true, force: true });
  }

  function run(cmd, args, label) {
    process.stdout.write(`\n[build] ${label}…\n`);

    // On Windows, .cmd wrappers require the shell. Node warns (DEP0190) when
    // args are passed as a separate array with shell:true, so we join them into
    // a single command string instead.
    const isWindows = process.platform === "win32";
    const spawnCmd = isWindows ? [cmd, ...args].join(" ") : cmd;
    const spawnArgs = isWindows ? [] : args;

    const result = spawnSync(spawnCmd, spawnArgs, {
      stdio: "inherit",
      encoding: "utf8",
      shell: isWindows,
    });

    if (result.error) {
      process.stderr.write(`[build] Failed to start '${label}': ${result.error.message}\n`);
      process.exit(1);
    }

    if (result.status !== 0) {
      process.stderr.write(`[build] '${label}' exited with code ${result.status}. Aborting build.\n`);
      process.exit(result.status ?? 1);
    }
  }

  if (runMigrations) {
    process.stdout.write("[build] RUN_DB_MIGRATIONS=true — running production migration steps.\n");

    // Step 1: resolve any pre-existing baseline migrations so deploy doesn't choke.
    run(node, [path.join(__dirname, "ensure-prisma-baseline.mjs")], "ensure-prisma-baseline");

    // Step 2: apply any pending migrations to the production database.
    // A failure here is a genuine production problem → build MUST fail.
    run(npx, ["prisma", "migrate", "deploy"], "prisma migrate deploy");
  } else {
    process.stdout.write(
      "[build] RUN_DB_MIGRATIONS is not 'true' — skipping database migration steps (local/CI build).\n"
    );
  }

  // Always: generate the Prisma Client from the schema (no DB connection needed).
  run(npx, ["prisma", "generate"], "prisma generate");

  // Always: compile the Next.js application.
  run(npx, ["next", "build"], "next build");
}

main().catch((e) => {
  console.error('[build] Fatal error:', e);
  process.exit(1);
});
