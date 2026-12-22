import { closePool } from "./client";
import { applyMigrations } from "./migrate";

/** Point d'entrée CLI (`npm run db:migrate`). Séparé du module bibliothèque pour ne jamais s'exécuter dans le bundle Nitro. */
async function main() {
  console.log("Running database migrations...");
  try {
    await applyMigrations();
    console.log("Migrations completed successfully");
  } catch (error) {
    console.error("Migration failed:", error);
    process.exitCode = 1;
  } finally {
    await closePool();
  }
}

void main();
