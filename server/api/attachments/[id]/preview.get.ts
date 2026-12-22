import { createError, defineEventHandler, getRouterParam, setHeader } from "h3";
import { parseValue } from "#http";
import { downloadAttachment } from "#services";
import { uuidSchema } from "#validation";

const PREVIEW_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
]);

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Pièce jointe invalide",
  );
  const file = await downloadAttachment(id);

  if (!file) {
    throw createError({
      statusCode: 404,
      statusMessage: "Pièce jointe introuvable",
      message: "Pièce jointe introuvable",
    });
  }

  const contentType = (
    file.attachment.fileType.toLowerCase().split(";")[0] ?? ""
  ).trim();
  if (!PREVIEW_TYPES.has(contentType)) {
    throw createError({
      statusCode: 415,
      statusMessage: "Aperçu indisponible pour ce type de fichier",
      message: "Aperçu indisponible pour ce type de fichier",
    });
  }

  setHeader(event, "Content-Type", contentType);
  setHeader(
    event,
    "Content-Disposition",
    `inline; filename*=UTF-8''${encodeURIComponent(file.attachment.fileName)}`,
  );
  setHeader(event, "Content-Length", String(file.buffer.length));
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "private, no-store");

  return file.buffer;
});
