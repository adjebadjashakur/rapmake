import { createError, defineEventHandler, getRouterParam, setHeader } from "h3";
import { downloadAttachment } from "#services";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const file = await downloadAttachment(id);

  if (!file) {
    throw createError({
      statusCode: 404,
      statusMessage: "Pièce jointe introuvable",
    });
  }

  setHeader(event, "Content-Type", file.attachment.fileType);
  setHeader(
    event,
    "Content-Disposition",
    `attachment; filename*=UTF-8''${encodeURIComponent(file.attachment.fileName)}`,
  );
  setHeader(event, "Content-Length", String(file.buffer.length));

  return file.buffer;
});
