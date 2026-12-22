import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseValue } from "#http";
import { deleteReportTemplate } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Modèle invalide",
  );
  const deleted = await deleteReportTemplate(id);
  if (!deleted) {
    throw createError({
      statusCode: 404,
      statusMessage: "Modèle introuvable",
      message: "Modèle introuvable",
    });
  }
  return { success: true };
});
