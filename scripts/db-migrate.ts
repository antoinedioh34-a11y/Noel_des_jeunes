import { loadEnvConfig } from "@next/env";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { configureDatabaseUrl, DATABASE_URL_ENV_NAMES, isPostgresDatabaseUrl } from "../lib/database-url";

loadEnvConfig(process.cwd());
const database = configureDatabaseUrl();
if (!database) {
  console.error(`Database URL missing. Configure one of: ${DATABASE_URL_ENV_NAMES.join(", ")}.`);
  process.exit(1);
}
if (!isPostgresDatabaseUrl(database.url)) {
  console.error(`${database.variable} must contain a PostgreSQL connection URL.`);
  process.exit(1);
}

const migrationArgs = process.argv.slice(2);
if (migrationArgs.length === 0 || !["deploy", "dev", "resolve"].includes(migrationArgs[0])) {
  console.error("Usage: db-migrate.ts <deploy|dev|resolve> [Prisma migration arguments].");
  process.exit(1);
}

const prismaCli = join(process.cwd(), "node_modules", "prisma", "build", "index.js");
const result = spawnSync(process.execPath, [prismaCli, "migrate", ...migrationArgs], {
  env: process.env,
  stdio: "inherit",
});
if (result.error) {
  console.error("Could not run Prisma migration.");
  process.exitCode = 1;
} else {
  process.exitCode = result.status ?? 1;
}
