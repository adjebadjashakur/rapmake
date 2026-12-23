import { defineEventHandler } from "h3";
import { handleProfileSignatureUpload } from "../../utils/signatureUpload";

export default defineEventHandler(async (event) => {
  return await handleProfileSignatureUpload(event, "supervisor");
});
