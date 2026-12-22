import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseBody, parseValue } from "#http";
import { updateStageDocument } from "#services";
import { stageDocumentUpdateSchema, uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Document invalide",
  );
  const body = await parseBody(event, stageDocumentUpdateSchema);
  const updated = await updateStageDocument(id, body);
  if (!updated) {
    throw createError({
      statusCode: 404,
      statusMessage: "Document introuvable",
      message: "Document introuvable",
    });
  }
  return updated;
});
