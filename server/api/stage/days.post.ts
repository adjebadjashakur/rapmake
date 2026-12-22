import { defineEventHandler } from "h3";
import { parseBody } from "#http";
import { upsertStageDay } from "#services";
import { stageDaySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const body = await parseBody(event, stageDaySchema);
  return await upsertStageDay(body);
});
