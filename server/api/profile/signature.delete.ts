import { defineEventHandler } from "h3";
import { deleteProfileSignature } from "#services";

export default defineEventHandler(async () => {
  const profile = await deleteProfileSignature("intern");
  return profile ?? { success: true };
});
