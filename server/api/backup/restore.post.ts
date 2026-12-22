import { createError, defineEventHandler } from "h3";
import { parseBody } from "#http";
import { restoreBackup } from "#services";
import { backupRestoreSchema } from "#validation";

/** Taille maximale acceptée pour un fichier de sauvegarde (100 Mo). */
const MAX_BACKUP_BODY = 100 * 1024 * 1024;

export default defineEventHandler(async (event) => {
  const backup = await parseBody(event, backupRestoreSchema, {
    maxBytes: MAX_BACKUP_BODY,
    tooLargeMessage: "Sauvegarde trop volumineuse (100 Mo maximum)",
  });
  try {
    const result = await restoreBackup(backup);
    return { success: true, ...result };
  } catch (error) {
    throw createError({
      statusCode: 400,
      statusMessage:
        error instanceof Error
          ? error.message
          : "Échec de la restauration de la sauvegarde",
      message:
        error instanceof Error
          ? error.message
          : "Échec de la restauration de la sauvegarde",
    });
  }
});
