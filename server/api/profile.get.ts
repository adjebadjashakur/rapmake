import { defineEventHandler } from "h3";
import { getProfile } from "#services";

export default defineEventHandler(async () => {
  return await getProfile();
});
