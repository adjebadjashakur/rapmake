import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseValue } from "#http";
import { deleteStageDocumentFile } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Document invalide",
  );
  const updated = await deleteStageDocumentFile(id);
  if (!updated) {
    throw createError({
      statusCode: 404,
      statusMessage: "Document introuvable",
      message: "Document introuvable",
    });
  }
  return updated;
});
