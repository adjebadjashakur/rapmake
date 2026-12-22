import { createError, defineEventHandler, getRouterParam, setHeader } from "h3";
import { parseValue } from "#http";
import { getProfileLogo } from "#services";
import { logoKindSchema } from "#validation";

export default defineEventHandler(async (event) => {
  const kind = parseValue(
    logoKindSchema,
    getRouterParam(event, "kind") ?? "",
    "Type de logo invalide",
  );
  const logo = await getProfileLogo(kind);
  if (!logo) {
    throw createError({
      statusCode: 404,
      statusMessage: "Logo introuvable",
      message: "Logo introuvable",
    });
  }

  setHeader(event, "Content-Type", logo.fileType);
  setHeader(
    event,
    "Content-Disposition",
    `inline; filename*=UTF-8''${encodeURIComponent(logo.fileName)}`,
  );
  setHeader(event, "Content-Length", String(logo.buffer.length));
  setHeader(event, "X-Content-Type-Options", "nosniff");
  setHeader(event, "Cache-Control", "private, no-store");
  return logo.buffer;
});
