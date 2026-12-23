import { createError, defineEventHandler, getRouterParam, setHeader } from "h3";
import { parseValue } from "#http";
import { getProject } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Projet invalide",
  );
  const project = await getProject(id);
  if (!project) {
    throw createError({
      statusCode: 404,
      statusMessage: "Projet introuvable",
      message: "Projet introuvable",
    });
  }
  setHeader(event, "Cache-Control", "no-store");
  return project;
});
