import { defineEventHandler } from "h3";
import { parseQuery } from "#http";
import { getStageDays } from "#services";
import { stageDaysQuerySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const query = parseQuery(event, stageDaysQuerySchema);
  const filters: { from?: string; to?: string } = {};
  if (query.from) filters.from = query.from;
  if (query.to) filters.to = query.to;
  return await getStageDays(filters);
});
