import {
  createError,
  defineEventHandler,
  getQuery,
  getRouterParam,
  setHeader,
} from "h3";
import { generateDailyPdfBuffer } from "#services";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  const preview = getQuery(event).preview === "true";
  const result = await generateDailyPdfBuffer(id);

  if (!result) {
    throw createError({
      statusCode: 404,
      statusMessage: "Rapport introuvable",
    });
  }

  setHeader(event, "Content-Type", "application/pdf");
  setHeader(
    event,
    "Content-Disposition",
    `${preview ? "inline" : "attachment"}; filename="rapport-${result.report.reportDate}.pdf"`,
  );
  setHeader(event, "Content-Length", String(result.buffer.length));

  return result.buffer;
});
