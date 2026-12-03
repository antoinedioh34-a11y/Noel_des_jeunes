export const DATABASE_URL_ENV_NAMES = [
  "STORAGE_DATABASE_URL",
  "STORAGE_URL",
  "DATABASE_URL",
] as const;

export type DatabaseUrlVariable = (typeof DATABASE_URL_ENV_NAMES)[number];

export function resolveDatabaseUrl(
  env: NodeJS.ProcessEnv = process.env,
): { url: string; variable: DatabaseUrlVariable } | null {
  for (const variable of DATABASE_URL_ENV_NAMES) {
    const url = env[variable]?.trim();
    if (url) return { url, variable };
  }
  return null;
}

export function configureDatabaseUrl(env: NodeJS.ProcessEnv = process.env) {
  const resolved = resolveDatabaseUrl(env);
  if (resolved) env.DATABASE_URL = resolved.url;
  return resolved;
}

export function isPostgresDatabaseUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const isPostgres = url.protocol === "postgres:" || url.protocol === "postgresql:";
    return isPostgres && url.hostname.length > 0 && url.pathname.length > 1;
  } catch {
    return false;
  }
}
