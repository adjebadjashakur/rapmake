import { defineEventHandler } from "h3";
import { parseQuery } from "#http";
import { getTimesheet } from "#services";
import { timesheetQuerySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const query = parseQuery(event, timesheetQuerySchema);
  return await getTimesheet(query.month);
});
