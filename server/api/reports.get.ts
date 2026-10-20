import { defineEventHandler } from "h3";
import { getReports } from "#services";

export default defineEventHandler(async () => {
  return await getReports();
});
