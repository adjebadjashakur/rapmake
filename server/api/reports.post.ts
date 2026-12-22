import { createError, defineEventHandler } from "h3";
import { parseBody } from "#http";
import { createReport, getReportByDate, isUniqueViolation } from "#services";
import { reportCreateSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const body = await parseBody(event, reportCreateSchema);

  const existing = await getReportByDate(body.reportDate);
  if (existing) {
    throw createError({
      statusCode: 409,
      statusMessage: "Un rapport existe déjà pour cette date",
      message: "Un rapport existe déjà pour cette date",
      data: { reportId: existing.id },
    });
  }

  try {
    return await createReport(body);
  } catch (error) {
    if (isUniqueViolation(error)) {
      const conflict = await getReportByDate(body.reportDate);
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
