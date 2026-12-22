import { defineEventHandler, getRouterParam } from "h3";
import { parseValue } from "#http";
import { getReportByDate } from "#services";
import { dateOnlySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const date = parseValue(
    dateOnlySchema,
    getRouterParam(event, "date") ?? "",
    "Date invalide",
  );
  return getReportByDate(date);
});
