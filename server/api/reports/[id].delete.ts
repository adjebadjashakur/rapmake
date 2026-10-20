import { defineEventHandler, getRouterParam } from "h3";
import { deleteReport } from "#services";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  await deleteReport(id);
  return { success: true };
});
