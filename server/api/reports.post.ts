import { createError, defineEventHandler, readBody } from "h3";
import { createReport, getReportByDate } from "#services";

export default defineEventHandler(async (event) => {
  const body = await readBody(event);

  if (!body?.reportDate) {
    throw createError({
      statusCode: 400,
      statusMessage: "Le champ reportDate est obligatoire",
    });
  }

  const existing = await getReportByDate(String(body.reportDate));
  if (existing) {
    throw createError({
      statusCode: 409,
      statusMessage: "Un rapport existe déjà pour cette date",
      data: { reportId: existing.id },
    });
  }

  return await createReport(body);
});
