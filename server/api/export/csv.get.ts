import { defineEventHandler, setHeader } from "h3";
import { parseQuery } from "#http";
import { exportReportsCsv } from "#services";
import { reportsQuerySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const query = parseQuery(event, reportsQuerySchema);
  const filters: {
    from?: string;
    to?: string;
    status?: string;
    projectId?: string;
    q?: string;
  } = {};
  if (query.from) filters.from = query.from;
  if (query.to) filters.to = query.to;
  if (query.status) filters.status = query.status;
  if (query.projectId) filters.projectId = query.projectId;
  if (query.q) filters.q = query.q;
  const csv = await exportReportsCsv(filters);
  const date = new Date().toISOString().slice(0, 10);

  setHeader(event, "Content-Type", "text/csv; charset=utf-8");
  setHeader(
    event,
    "Content-Disposition",
    `attachment; filename="rapports-${date}.csv"`,
  );
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "no-store");
  return csv;
});
