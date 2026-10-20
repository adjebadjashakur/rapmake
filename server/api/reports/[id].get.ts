import { createError, defineEventHandler, getRouterParam } from "h3";
import { getReport } from "#services";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const report = await getReport(id);

  if (!report) {
    throw createError({
      statusCode: 404,
      statusMessage: "Rapport introuvable",
    });
  }
  return report;
});
