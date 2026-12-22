import {
  createError,
  defineEventHandler,
  getQuery,
  getRouterParam,
  setHeader,
} from "h3";
import { parseValue } from "#http";
import { downloadStageDocumentFile } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Document invalide",
  );
  const preview = getQuery(event)["preview"] === "true";
  const file = await downloadStageDocumentFile(id);
  if (!file) {
    throw createError({
      statusCode: 404,
      statusMessage: "Fichier introuvable",
      message: "Fichier introuvable",
    });
  }

  setHeader(event, "Content-Type", file.fileType || "application/octet-stream");
  setHeader(
    event,
    "Content-Disposition",
    `${preview ? "inline" : "attachment"}; filename*=UTF-8''${encodeURIComponent(file.fileName)}`,
  );
  setHeader(event, "Content-Length", String(file.buffer.length));
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "private, no-store");
  return file.buffer;
});
