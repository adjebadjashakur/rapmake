import { defineEventHandler, getRouterParam } from "h3";
import { parseQuery, parseValue } from "#http";
import { getReportByDate } from "#services";
import { dateOnlySchema, reportByDateQuerySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const date = parseValue(
    dateOnlySchema,
    getRouterParam(event, "date") ?? "",
    "Date invalide",
  );
  const query = parseQuery(event, reportByDateQuerySchema);
  return getReportByDate(date, query.projectId ?? null);
});
