import { defineEventHandler, getRouterParam } from "h3";
import { getAttachments } from "#services";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  return await getAttachments(id);
});
