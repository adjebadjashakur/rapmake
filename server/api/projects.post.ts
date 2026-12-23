import { createError, defineEventHandler } from "h3";
import { parseBody } from "#http";
import { createProject, isUniqueViolation } from "#services";
import { projectCreateSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const body = await parseBody(event, projectCreateSchema);
  try {
    return await createProject(body);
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
