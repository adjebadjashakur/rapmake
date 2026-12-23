import { createError, defineEventHandler, getRouterParam } from "h3";
import { parseValue } from "#http";
import { deleteProject } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Projet invalide",
  );
  const deleted = await deleteProject(id);
  if (!deleted) {
    throw createError({
      statusCode: 404,
      statusMessage: "Projet introuvable",
      message: "Projet introuvable",
    });
  }
  return { success: true };
});
