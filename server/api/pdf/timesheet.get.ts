import { defineEventHandler, getQuery, setHeader } from "h3";
import { parseQuery } from "#http";
import { generateTimesheetPdfBuffer } from "#services";
import { timesheetQuerySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const query = parseQuery(event, timesheetQuerySchema);
  const preview = getQuery(event)["preview"] === "true";
  const { buffer } = await generateTimesheetPdfBuffer(query.month);

  setHeader(event, "Content-Type", "application/pdf");
  setHeader(
    event,
    "Content-Disposition",
    `${preview ? "inline" : "attachment"}; filename="releve-heures-${query.month}.pdf"`,
  );
  setHeader(event, "Content-Length", String(buffer.length));
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "private, no-store");
  return buffer;
});
