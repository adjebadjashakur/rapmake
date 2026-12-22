import { createError, defineEventHandler, getRouterParam, setHeader } from "h3";
import { parseValue } from "#http";
import { downloadAttachment } from "#services";
import { uuidSchema } from "#validation";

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

  setHeader(
    event,
    "Content-Type",
    file.attachment.fileType || "application/octet-stream",
  );
  setHeader(
    event,
    "Content-Disposition",
    `attachment; filename*=UTF-8''${encodeURIComponent(file.attachment.fileName)}`,
  );
  setHeader(event, "Content-Length", String(file.buffer.length));
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "private, no-store");

  return file.buffer;
});
