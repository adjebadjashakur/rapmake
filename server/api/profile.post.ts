import { defineEventHandler } from "h3";
import { parseBody } from "#http";
import { saveProfile } from "#services";
import { profileSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const body = await parseBody(event, profileSchema);
  return await saveProfile(body);
});
