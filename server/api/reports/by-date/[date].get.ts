import { createError, defineEventHandler, getRouterParam } from "h3";
import { getReportByDate } from "#services";

export default defineEventHandler(async (event) => {
  const date = getRouterParam(event, "date");
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw createError({ statusCode: 400, statusMessage: "Date invalide" });
  }
  return getReportByDate(date);
});
