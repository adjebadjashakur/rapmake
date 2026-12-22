import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseValue, readFormDataLimited } from "#http";
import { uploadProfileLogo } from "#services";
import { getMaxLogoSize, isAllowedLogo } from "#storage";
import { logoKindSchema } from "#validation";

/** Marge pour les en-têtes multipart. */
const MULTIPART_OVERHEAD = 256 * 1024;

export default defineEventHandler(async (event) => {
  const kind = parseValue(
    logoKindSchema,
    getRouterParam(event, "kind") ?? "",
    "Type de logo invalide",
  );

  const formData = await readFormDataLimited(
    event,
    getMaxLogoSize() + MULTIPART_OVERHEAD,
    "Logo trop volumineux (2 Mo maximum)",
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
  if (buffer.length > getMaxLogoSize()) {
    throw createError({
      statusCode: 413,
      statusMessage: "Logo trop volumineux (2 Mo maximum)",
      message: "Logo trop volumineux (2 Mo maximum)",
    });
  }

  const fileName = (candidate.name || "logo.png").trim().slice(0, 255);
  const mimeType = candidate.type || "application/octet-stream";
  if (!isAllowedLogo(fileName, mimeType)) {
    throw createError({
      statusCode: 415,
      statusMessage: "Format de logo non autorisé (PNG ou JPEG uniquement)",
      message: "Format de logo non autorisé (PNG ou JPEG uniquement)",
    });
  }

  try {
    return await uploadProfileLogo(kind, {
      buffer,
      originalName: fileName,
      mimeType,
      size: buffer.length,
    });
  } catch (error) {
    throw createError({
      statusCode: 400,
      statusMessage:
        error instanceof Error ? error.message : "Échec de l'envoi du logo",
      message:
        error instanceof Error ? error.message : "Échec de l'envoi du logo",
    });
  }
});
