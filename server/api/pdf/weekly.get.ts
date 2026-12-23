import { defineEventHandler, setHeader } from "h3";
import { parseQuery } from "#http";
import { generateWeeklyPdfBuffer } from "#services";
import { weeklyPdfQuerySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const query = parseQuery(event, weeklyPdfQuerySchema);
  const buffer = await generateWeeklyPdfBuffer(
    query.from,
    query.to,
    query.weekNo,
    query.projectId,
  );

  setHeader(event, "Content-Type", "application/pdf");
  setHeader(
    event,
    "Content-Disposition",
    `attachment; filename="rapport-hebdo-${query.from}.pdf"`,
  );
  setHeader(event, "Content-Length", String(buffer.length));
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "no-store");

  return buffer;
});
