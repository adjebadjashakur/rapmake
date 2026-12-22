import { defineEventHandler } from "h3";
import { getStageDocuments } from "#services";

export default defineEventHandler(async () => {
  return await getStageDocuments();
});
