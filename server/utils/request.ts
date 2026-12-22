import {
  createError,
  getQuery,
  getRequestHeader,
  isError,
  readBody,
  type H3Event,
} from "h3";
import type { ZodType } from "zod";

type ValidationIssue = {
  path?: PropertyKey[];
  message?: string;
};

function issuesMessage(issues: ValidationIssue[] | undefined): string {
  const first = issues?.[0];
  if (!first) return "Données invalides";
  const path = (first.path ?? [])
    .filter(
      (part): part is string | number =>
        typeof part === "string" || typeof part === "number",
    )
    .join(".");
  const message = first.message || "Valeur invalide";
  return path ? `${path} : ${message}` : message;
}

function validationError(issues: ValidationIssue[] | undefined) {
  const message = `Données invalides — ${issuesMessage(issues)}`;
  return createError({
    statusCode: 400,
    statusMessage: message,
    message,
    data: {
      issues: (issues ?? []).map((issue) => ({
        path: issue.path ?? [],
        message: issue.message ?? "Valeur invalide",
      })),
    },
  });
}

/**
 * Lit et valide le corps JSON de la requête ; lève une HTTP 400 si invalide.
 * Si `maxBytes` est fourni, le flux est lu avec une limite réelle (HTTP 413 au
 * dépassement) sans passer par `assertBodySize` de h3.
 */
export async function parseBody<T>(
  event: H3Event,
  schema: ZodType<T>,
  options?: { maxBytes?: number; tooLargeMessage?: string },
): Promise<T> {
  let raw: unknown;
  const tooLargeMessage =
    options?.tooLargeMessage ?? "Corps de requête trop volumineux";
  try {
    if (options?.maxBytes !== undefined) {
      const contentLength = getRequestHeader(event, "content-length");
      if (contentLength) {
        const announced = Number(contentLength);
        if (Number.isFinite(announced) && announced > options.maxBytes) {
          throw tooLargeError(tooLargeMessage);
        }
      }
      const body = event.req.body;
      const bytes = body
        ? await readBytesLimited(body, options.maxBytes, tooLargeMessage, () =>
            createError({
              statusCode: 400,
              statusMessage: "Corps de requête JSON invalide",
              message: "Corps de requête JSON invalide",
            }),
          )
        : new Uint8Array(0);
      const text = new TextDecoder("utf-8").decode(bytes);
      raw = text ? JSON.parse(text) : {};
    } else {
      raw = (await readBody(event)) ?? {};
    }
  } catch (error) {
    // Préserve les erreurs HTTP déjà qualifiées (ex. 413 corps trop volumineux).
    if (isError(error)) throw error;
    throw createError({
      statusCode: 400,
      statusMessage: "Corps de requête JSON invalide",
      message: "Corps de requête JSON invalide",
    });
  }
  const result = schema.safeParse(raw);
  if (!result.success) throw validationError(result.error.issues);
  return result.data;
}

/** Valide les paramètres de requête (`?from=...&to=...`). */
export function parseQuery<T>(event: H3Event, schema: ZodType<T>): T {
  const raw = getQuery(event);
  const normalized: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    // Les champs optionnels vides (`?from=&status=`) sont traités comme absents.
    if (value === undefined || value === "") continue;
    normalized[key] = Array.isArray(value) ? value[value.length - 1] : value;
  }
  const result = schema.safeParse(normalized);
  if (!result.success) throw validationError(result.error.issues);
  return result.data;
}

/** Valide une valeur simple (ex. un paramètre de route). */
export function parseValue<T>(
  schema: ZodType<T>,
  value: unknown,
  message = "Paramètre invalide",
): T {
  const result = schema.safeParse(value);
  if (!result.success) {
    throw createError({
      statusCode: 400,
      statusMessage: `${message} — ${issuesMessage(result.error.issues)}`,
      message: `${message} — ${issuesMessage(result.error.issues)}`,
      data: { issues: result.error.issues },
    });
  }
  return result.data;
}

function tooLargeError(message: string) {
  return createError({
    statusCode: 413,
    statusMessage: message,
    message,
  });
}

function invalidMultipartError() {
  return createError({
    statusCode: 400,
    statusMessage: "Requête multipart invalide",
    message: "Requête multipart invalide",
  });
}

/** Lit un flux binaire en mémoire en refusant tout dépassement de `maxBytes`. */
async function readBytesLimited(
  body: ReadableStream<Uint8Array>,
  maxBytes: number,
  tooLargeMessage: string,
  createInvalidError: () => Error = invalidMultipartError,
): Promise<Uint8Array> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      total += value.byteLength;
      if (total > maxBytes) {
        await reader.cancel().catch(() => {});
        throw tooLargeError(tooLargeMessage);
      }
      chunks.push(value);
    }
  } catch (error) {
    if (isError(error)) throw error;
    throw createInvalidError();
  } finally {
    reader.releaseLock();
  }
  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

/**
 * Lit et limite un formulaire `multipart/form-data` sans passer par
 * `assertBodySize` (dont le proxy de flux perd le `Content-Type` pour `formData()`).
 * Lève 413 si le corps dépasse `maxBytes` et 400 si le formulaire est invalide.
 */
export async function readFormDataLimited(
  event: H3Event,
  maxBytes: number,
  tooLargeMessage = "Fichier trop volumineux",
): Promise<FormData> {
  const contentType = getRequestHeader(event, "content-type") ?? "";
  if (!/^multipart\/form-data\b/i.test(contentType)) {
    throw invalidMultipartError();
  }
  const contentLength = getRequestHeader(event, "content-length");
  if (contentLength) {
    const announced = Number(contentLength);
    if (Number.isFinite(announced) && announced > maxBytes) {
      throw tooLargeError(tooLargeMessage);
    }
  }
  const body = event.req.body;
  if (!body) throw invalidMultipartError();
  const bytes = await readBytesLimited(body, maxBytes, tooLargeMessage);
  try {
    return await new Response(bytes, {
      headers: { "content-type": contentType },
    }).formData();
  } catch {
    throw invalidMultipartError();
  }
}
