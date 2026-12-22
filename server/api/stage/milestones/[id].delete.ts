import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseValue } from "#http";
import { deleteStageMilestone } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Jalon invalide",
  );
  const deleted = await deleteStageMilestone(id);
  if (!deleted) {
    throw createError({
      statusCode: 404,
      statusMessage: "Jalon introuvable",
      message: "Jalon introuvable",
    });
  }
  return { success: true };
});
