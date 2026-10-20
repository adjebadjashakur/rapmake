import { defineEventHandler, readBody } from "h3";
import { saveProfile } from "#services";

export default defineEventHandler(async (event) => {
  const body = (await readBody(event)) ?? {};
  return await saveProfile(body);
});
