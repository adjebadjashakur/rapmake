import { defineEventHandler, getRouterParam } from "h3";
import { deleteAttachment } from "#services";

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, "id")!;
  await deleteAttachment(id);
  return { success: true };
});
