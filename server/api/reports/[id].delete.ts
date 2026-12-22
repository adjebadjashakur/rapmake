import { createError, defineEventHandler, getRouterParam, setHeader } from "h3";
import { parseValue } from "#http";
import { deleteReport } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Rapport invalide",
  );
  const deleted = await deleteReport(id);
  if (!deleted) {
    throw createError({
      statusCode: 404,
      statusMessage: "Rapport introuvable",
      message: "Rapport introuvable",
    });
  }
  setHeader(event, "Cache-Control", "no-store");
  return { success: true };
});
