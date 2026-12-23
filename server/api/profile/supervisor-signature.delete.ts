import { defineEventHandler } from "h3";
import { deleteProfileSignature } from "#services";

export default defineEventHandler(async () => {
  const profile = await deleteProfileSignature("supervisor");
  return profile ?? { success: true };
});
