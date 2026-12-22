import { defineEventHandler } from "h3";
import { parseBody } from "#http";
import { createStageDocument } from "#services";
import { stageDocumentCreateSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const body = await parseBody(event, stageDocumentCreateSchema);
  return await createStageDocument(body);
});
