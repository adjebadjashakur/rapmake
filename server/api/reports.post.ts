import { createError, defineEventHandler } from "h3";
import { parseBody } from "#http";
import {
  createReport,
  getProject,
  getReportByDate,
  isUniqueViolation,
} from "#services";
import { reportCreateSchema } from "#validation";

function conflictMessage(projectId?: string | null): string {
  return projectId
    ? "Un rapport existe déjà pour ce projet à cette date"
    : "Un rapport existe déjà pour cette date";
}

export default defineEventHandler(async (event) => {
  const body = await parseBody(event, reportCreateSchema);

  if (body.projectId && !(await getProject(body.projectId))) {
    throw createError({
      statusCode: 400,
      statusMessage: "Projet introuvable",
      message: "Projet introuvable",
    });
  }

  const existing = await getReportByDate(
    body.reportDate,
    body.projectId ?? null,
  );
  if (existing) {
    const message = conflictMessage(body.projectId);
    throw createError({
      statusCode: 409,
      statusMessage: message,
      message,
      data: { reportId: existing.id },
    });
  }

  try {
    return await createReport(body);
  } catch (error) {
    if (isUniqueViolation(error)) {
      const conflict = await getReportByDate(
        body.reportDate,
        body.projectId ?? null,
      );
      const message = conflictMessage(body.projectId);
      throw createError({
        statusCode: 409,
        statusMessage: message,
        message,
        data: { reportId: conflict?.id },
      });
    }
    throw error;
  }
});
