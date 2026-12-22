import { defineEventHandler } from "h3";
import { parseBody } from "#http";
import { createStageMilestone } from "#services";
import { stageMilestoneCreateSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const body = await parseBody(event, stageMilestoneCreateSchema);
  return await createStageMilestone(body);
});
