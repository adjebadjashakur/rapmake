import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseBody, parseValue } from "#http";
import { getReportByDate, isUniqueViolation, updateReport } from "#services";
import { reportUpdateSchema, uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Rapport invalide",
  );
  const body = await parseBody(event, reportUpdateSchema);

  if (body.reportDate) {
    const existing = await getReportByDate(body.reportDate);
    if (existing && existing.id !== id) {
      throw createError({
        statusCode: 409,
        statusMessage: "Un rapport existe déjà pour cette date",
        message: "Un rapport existe déjà pour cette date",
        data: { reportId: existing.id },
      });
    }
  }

  try {
    const report = await updateReport(id, body);
    if (!report) {
      throw createError({
        statusCode: 404,
        statusMessage: "Rapport introuvable",
        message: "Rapport introuvable",
      });
    }
    return report;
  } catch (error) {
    if (isUniqueViolation(error)) {
      const conflict = body.reportDate
        ? await getReportByDate(body.reportDate)
        : null;
      throw createError({
        statusCode: 409,
        statusMessage: "Un rapport existe déjà pour cette date",
        message: "Un rapport existe déjà pour cette date",
        data: { reportId: conflict?.id },
      });
    }
    throw error;
  }
});
