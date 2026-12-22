import { defineEventHandler } from "h3";
import { parseBody } from "#http";
import { createReportTemplate } from "#services";
import { reportTemplateSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const body = await parseBody(event, reportTemplateSchema);
  return await createReportTemplate(body);
});
