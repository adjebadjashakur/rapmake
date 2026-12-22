import {
  createError,
  defineEventHandler,
  getQuery,
  getRouterParam,
  setHeader,
} from "h3";
import { parseValue } from "#http";
import { generateDailyPdfBuffer } from "#services";
import { uuidSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const id = parseValue(
    uuidSchema,
    getRouterParam(event, "id") ?? "",
    "Rapport invalide",
  );
  const preview = getQuery(event)["preview"] === "true";
  const result = await generateDailyPdfBuffer(id);

  if (!result) {
    throw createError({
      statusCode: 404,
      statusMessage: "Rapport introuvable",
      message: "Rapport introuvable",
    });
  }

  setHeader(event, "Content-Type", "application/pdf");
  setHeader(
    event,
    "Content-Disposition",
    `${preview ? "inline" : "attachment"}; filename="rapport-${result.report.reportDate}.pdf"`,
  );
  setHeader(event, "Content-Length", String(result.buffer.length));
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "private, no-store");

  return result.buffer;
});
