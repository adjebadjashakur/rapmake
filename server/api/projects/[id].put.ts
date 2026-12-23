import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseBody, parseValue } from "#http";
import { isUniqueViolation, updateProject } from "#services";
import { projectUpdateSchema, uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Projet invalide",
  );
  const body = await parseBody(event, projectUpdateSchema);
  try {
    const project = await updateProject(id, body);
    if (!project) {
      throw createError({
        statusCode: 404,
        statusMessage: "Projet introuvable",
        message: "Projet introuvable",
      });
    }
    return project;
  } catch (error) {
    if (
      isUniqueViolation(error) ||
      (error instanceof Error &&
        error.message === "Un projet porte déjà ce nom")
    ) {
      throw createError({
        statusCode: 409,
        statusMessage: "Un projet porte déjà ce nom",
        message: "Un projet porte déjà ce nom",
      });
    }
    throw error;
  }
});
