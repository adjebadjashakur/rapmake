import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseBody, parseValue } from "#http";
import { updateStageMilestone } from "#services";
import { stageMilestoneUpdateSchema, uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Jalon invalide",
  );
  const body = await parseBody(event, stageMilestoneUpdateSchema);
  const updated = await updateStageMilestone(id, body);
  if (!updated) {
    throw createError({
      statusCode: 404,
      statusMessage: "Jalon introuvable",
      message: "Jalon introuvable",
    });
  }
  return updated;
});
