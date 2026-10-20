import { createError, defineEventHandler, getRouterParam, setHeader } from "h3";
import { downloadAttachment } from "#services";

const PREVIEW_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
  "application/pdf",
]);

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const file = await downloadAttachment(id);

  if (!file) {
    throw createError({
      statusCode: 404,
      statusMessage: "Pièce jointe introuvable",
    });
  }

  const contentType = file.attachment.fileType.toLowerCase();
  if (!PREVIEW_TYPES.has(contentType)) {
    throw createError({
      statusCode: 415,
      statusMessage: "Aperçu indisponible pour ce type de fichier",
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

  return file.buffer;
});
