import { applyMigrations } from "./migrate";

let ensured: Promise<void> | null = null;

/**
 * Applique les migrations Drizzle en attente, une seule fois par processus.
 * Source de vérité unique du schéma : `server/db/schema.ts` + `server/db/migrations/`.
 */
export function ensureSchema(): Promise<void> {
  if (!ensured) {
    ensured = applyMigrations().catch((error) => {
      // Autorise une nouvelle tentative si la base était temporairement indisponible.
      ensured = null;
      throw error;
    });
  }
  return ensured;
}
