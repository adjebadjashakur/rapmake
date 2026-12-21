import { pathToFileURL } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { getDb, getPool, closePool } from "./client";

export async function runMigrations() {
  console.log("Running database migrations...");
  try {
    const db = getDb();
    await migrate(db, { migrationsFolder: "./server/db/migrations" });
    console.log("Migrations completed successfully");
  } catch (error) {
    console.error("Migration failed:", error);
    throw error;
  } finally {
    await closePool();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  runMigrations().catch(() => process.exit(1));
}
