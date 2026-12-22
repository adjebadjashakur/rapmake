import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseValue } from "#http";
import { deleteStageDay } from "#services";
import { dateOnlySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const date = parseValue(
    dateOnlySchema,
    getRouterParam(event, "date") ?? "",
    "Date invalide",
  );
  const deleted = await deleteStageDay(date);
  if (!deleted) {
    throw createError({
      statusCode: 404,
      statusMessage: "Journée introuvable",
      message: "Journée introuvable",
    });
  }
  return { success: true };
});
