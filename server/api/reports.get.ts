import { defineEventHandler } from "h3";
import { parseQuery } from "#http";
import { getReports } from "#services";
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
  return await getReports(filters);
});
