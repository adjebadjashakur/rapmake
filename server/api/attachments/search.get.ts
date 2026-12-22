import { defineEventHandler } from "h3";
import { parseQuery } from "#http";
import { searchAttachmentReportIds } from "#services";
import { attachmentsSearchQuerySchema } from "#validation";

export default defineEventHandler(async (event) => {
  const query = parseQuery(event, attachmentsSearchQuerySchema);
  return searchAttachmentReportIds(query.q);
});
