import { defineEventHandler, setHeader } from "h3";
import { getProjects } from "#services";

export default defineEventHandler(async (event) => {
  setHeader(event, "Cache-Control", "no-store");
  return await getProjects();
});
