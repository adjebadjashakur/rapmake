import { defineEventHandler } from "h3";
import { getReportTemplates } from "#services";

export default defineEventHandler(async () => {
  return await getReportTemplates();
});
