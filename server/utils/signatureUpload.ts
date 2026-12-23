import { createError, type H3Event } from "h3";
import { uploadProfileSignature, type ProfileSignatureKind } from "../services";
import { getMaxLogoSize, isAllowedLogo } from "../storage/fileStorage";
import { readFormDataLimited } from "./request";

/** Marge pour les en-têtes multipart. */
const MULTIPART_OVERHEAD = 256 * 1024;

/**
 * Traite l'envoi multipart d'une signature électronique (stagiaire ou
 * maître de stage). Mutualise les contrôles taille/format et les erreurs HTTP.
 */
export async function handleProfileSignatureUpload(
  event: H3Event,
  kind: ProfileSignatureKind,
) {
  const formData = await readFormDataLimited(
    event,
    getMaxLogoSize() + MULTIPART_OVERHEAD,
    "Signature trop volumineuse (2 Mo maximum)",
  );

  const candidate = formData.get("file") ?? formData.values().next().value;
  if (!(candidate instanceof File)) {
    throw createError({
      statusCode: 400,
      statusMessage: "Aucun fichier reçu",
      message: "Aucun fichier reçu",
    });
  }

  const buffer = Buffer.from(await candidate.arrayBuffer());
  if (buffer.length === 0) {
    throw createError({
      statusCode: 400,
      statusMessage: "Aucun fichier reçu",
      message: "Aucun fichier reçu",
    });
  }
  if (buffer.length > getMaxLogoSize()) {
    throw createError({
      statusCode: 413,
      statusMessage: "Signature trop volumineuse (2 Mo maximum)",
      message: "Signature trop volumineuse (2 Mo maximum)",
    });
  }

  const fileName = (candidate.name || "signature.png").trim().slice(0, 255);
  const mimeType = candidate.type || "application/octet-stream";
  if (!isAllowedLogo(fileName, mimeType)) {
    throw createError({
      statusCode: 415,
      statusMessage:
        "Format de signature non autorisé (PNG ou JPEG uniquement)",
      message: "Format de signature non autorisé (PNG ou JPEG uniquement)",
    });
  }

  try {
    return await uploadProfileSignature(
      {
        buffer,
        originalName: fileName,
        mimeType,
        size: buffer.length,
      },
      kind,
    );
  } catch (error) {
    throw createError({
      statusCode: 400,
      statusMessage:
        error instanceof Error
          ? error.message
          : "Échec de l'envoi de la signature",
      message:
        error instanceof Error
          ? error.message
          : "Échec de l'envoi de la signature",
    });
  }
}
