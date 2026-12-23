import { createError, defineEventHandler, setHeader } from "h3";
import { getProfileSignature } from "#services";

export default defineEventHandler(async (event) => {
  const signature = await getProfileSignature("supervisor");
  if (!signature) {
    throw createError({
      statusCode: 404,
      statusMessage: "Signature du maître de stage introuvable",
      message: "Signature du maître de stage introuvable",
    });
  }

  setHeader(event, "Content-Type", signature.fileType);
  setHeader(
    event,
    "Content-Disposition",
    `inline; filename*=UTF-8''${encodeURIComponent(signature.fileName)}`,
  );
  setHeader(event, "Content-Length", String(signature.buffer.length));
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "private, no-store");
  return signature.buffer;
});
