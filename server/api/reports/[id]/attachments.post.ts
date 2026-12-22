import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseValue, readFormDataLimited } from "#http";
import { getReport, uploadAttachment } from "#services";
import { getMaxFileSize, isAllowedUpload } from "#storage";
import { uuidSchema } from "#validation";

/** Limite multipart : taille max du fichier + marge pour les en-têtes. */
const MULTIPART_OVERHEAD = 256 * 1024;

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Rapport invalide",
  );

  const report = await getReport(id);
  if (!report) {
    throw createError({
      statusCode: 404,
      statusMessage: "Rapport introuvable",
      message: "Rapport introuvable",
    });
  }

  const formData = await readFormDataLimited(
    event,
    getMaxFileSize() + MULTIPART_OVERHEAD,
    "Fichier trop volumineux",
  );

  const candidate = formData.get("file") ?? formData.values().next().value;
  if (!(candidate instanceof File)) {
    throw createError({
      statusCode: 400,
      statusMessage: "Aucun fichier reçu",
      message: "Aucun fichier reçu",
    });
  }

  const buffer = Buffer.from(await candidate.arrayBuffer());
  if (buffer.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Aucun fichier reçu",
      message: "Aucun fichier reçu",
    });
  }

  const fileName = (candidate.name || "fichier").trim();
  const mimeType = candidate.type || "application/octet-stream";

  if (fileName.length > 255) {
    throw createError({
      statusCode: 400,
      statusMessage: "Nom de fichier trop long (255 caractères maximum)",
      message: "Nom de fichier trop long (255 caractères maximum)",
    });
  }
  if (buffer.length > getMaxFileSize()) {
    throw createError({
      statusCode: 413,
      statusMessage: "Fichier trop volumineux",
      message: "Fichier trop volumineux",
    });
  }
  if (!isAllowedUpload(fileName, mimeType)) {
    throw createError({
      statusCode: 415,
      statusMessage: "Type de fichier non autorisé",
      message: "Type de fichier non autorisé",
    });
  }

  try {
    return await uploadAttachment(id, {
      buffer,
      originalName: fileName,
      mimeType,
      size: buffer.length,
    });
  } catch (error) {
    throw createError({
      statusCode: 400,
      statusMessage:
        error instanceof Error ? error.message : "Échec de l'envoi du fichier",
      message:
        error instanceof Error ? error.message : "Échec de l'envoi du fichier",
    });
  }
});
