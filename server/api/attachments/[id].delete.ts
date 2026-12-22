import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseValue } from "#http";
import { deleteAttachment } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Pièce jointe invalide",
  );
  const deleted = await deleteAttachment(id);
  if (!deleted) {
    throw createError({
      statusCode: 404,
      statusMessage: "Pièce jointe introuvable",
      message: "Pièce jointe introuvable",
    });
  }
  return { success: true };
});
