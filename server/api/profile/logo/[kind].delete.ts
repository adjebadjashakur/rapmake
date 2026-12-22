import { defineEventHandler, getRouterParam } from "h3";
import { parseValue } from "#http";
import { deleteProfileLogo } from "#services";
import { logoKindSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const kind = parseValue(
    logoKindSchema,
    getRouterParam(event, "kind") ?? "",
    "Type de logo invalide",
  );
  const profile = await deleteProfileLogo(kind);
  return profile ?? { success: true };
});
