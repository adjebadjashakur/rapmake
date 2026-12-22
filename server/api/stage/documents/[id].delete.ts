import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseValue } from "#http";
import { deleteStageDocument } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Document invalide",
  );
  const deleted = await deleteStageDocument(id);
  if (!deleted) {
    throw createError({
      statusCode: 404,
      statusMessage: "Document introuvable",
      message: "Document introuvable",
    });
  }
  return { success: true };
});
