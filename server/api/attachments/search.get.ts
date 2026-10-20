import { defineEventHandler, getQuery } from "h3";
import { searchAttachmentReportIds } from "#services";

export default defineEventHandler(async (event) => {
  const query = getQuery(event).q;
  return searchAttachmentReportIds(typeof query === "string" ? query : "");
});
