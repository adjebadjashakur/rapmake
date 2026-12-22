import { defineEventHandler, getQuery, setHeader } from "h3";
import { parseQuery } from "#http";
import { generateSynthesisPdfBuffer } from "#services";
import { periodQuerySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const query = parseQuery(event, periodQuerySchema);
  const preview = getQuery(event)["preview"] === "true";
  const { buffer } = await generateSynthesisPdfBuffer(query.from, query.to);

  const suffix = query.from ? `-${query.from}` : "";
  setHeader(event, "Content-Type", "application/pdf");
  setHeader(
    event,
    "Content-Disposition",
    `${preview ? "inline" : "attachment"}; filename="bilan-de-stage${suffix}.pdf"`,
  );
  setHeader(event, "Content-Length", String(buffer.length));
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "private, no-store");
  return buffer;
});
