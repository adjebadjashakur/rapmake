import {
  createError,
  defineEventHandler,
  getRouterParam,
  readMultipartFormData,
} from "h3";
import { uploadAttachment } from "#services";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const formData = await readMultipartFormData(event);

  const file = formData?.[0];
  if (!file?.data) {
    throw createError({
      statusCode: 400,
      statusMessage: "Aucun fichier reçu",
    });
  }

  try {
    return await uploadAttachment(id, {
      buffer: file.data,
      originalName: file.filename || "fichier",
      mimeType: file.type || "application/octet-stream",
      size: file.data.length,
    });
  } catch (error) {
    throw createError({
      statusCode: 400,
      statusMessage:
        error instanceof Error ? error.message : "Échec de l'envoi du fichier",
    });
  }
});
