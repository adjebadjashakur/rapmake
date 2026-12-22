import { resolve } from "node:path";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { getDb } from "./client";

export function getMigrationsFolder(): string {
  return resolve(process.env["MIGRATIONS_DIR"] || "server/db/migrations");
}

/**
 * Applique les migrations Drizzle en attente (sans fermer le pool).
 * Utilisé par `ensureSchema()` et par la CLI `migrate-cli.ts`.
 */
export async function applyMigrations(): Promise<void> {
  await migrate(getDb(), { migrationsFolder: getMigrationsFolder() });
}
