import { createError, defineEventHandler, getRouterParam, setHeader } from "h3";
import { parseValue } from "#http";
import { getAttachments, getReport } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Rapport invalide",
  );
  const report = await getReport(id);
  if (!report) {
    throw createError({
      statusCode: 404,
      statusMessage: "Rapport introuvable",
      message: "Rapport introuvable",
    });
  }
  setHeader(event, "Cache-Control", "no-store");
  return await getAttachments(id);
});
