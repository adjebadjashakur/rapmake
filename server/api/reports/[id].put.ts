import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseBody, parseValue } from "#http";
import {
  getProject,
  getReport,
  getReportByDate,
  isUniqueViolation,
  updateReport,
} from "#services";
import { reportUpdateSchema, uuidSchema } from "#validation";

function conflictMessage(projectId?: string | null): string {
  return projectId
    ? "Un rapport existe déjà pour ce projet à cette date"
    : "Un rapport existe déjà pour cette date";
}

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Rapport invalide",
  );
  const body = await parseBody(event, reportUpdateSchema);
  const current = await getReport(id);
  if (!current) {
    throw createError({
      statusCode: 404,
      statusMessage: "Rapport introuvable",
      message: "Rapport introuvable",
    });
  }

  if (body.projectId && !(await getProject(body.projectId))) {
    throw createError({
      statusCode: 400,
      statusMessage: "Projet introuvable",
      message: "Projet introuvable",
    });
  }

  const nextDate = body.reportDate ?? current.reportDate;
  const nextProjectId =
    body.projectId !== undefined ? body.projectId : current.projectId;

  if (body.reportDate !== undefined || body.projectId !== undefined) {
    const existing = await getReportByDate(nextDate, nextProjectId);
    if (existing && existing.id !== id) {
      const message = conflictMessage(nextProjectId);
      throw createError({
        statusCode: 409,
        statusMessage: message,
        message,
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
      const conflict = await getReportByDate(nextDate, nextProjectId);
      const message = conflictMessage(nextProjectId);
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
