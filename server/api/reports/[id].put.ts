import { createError, defineEventHandler, getRouterParam, readBody } from "h3";
import { getReportByDate, updateReport } from "#services";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const body = (await readBody(event)) ?? {};
  if (body.reportDate) {
    const existing = await getReportByDate(String(body.reportDate));
    if (existing && existing.id !== id) {
      throw createError({
        statusCode: 409,
        statusMessage: "Un rapport existe déjà pour cette date",
        data: { reportId: existing.id },
      });
    }
  }
  const report = await updateReport(id, body);

  if (!report) {
    throw createError({
      statusCode: 404,
      statusMessage: "Rapport introuvable",
    });
  }
  return report;
});
