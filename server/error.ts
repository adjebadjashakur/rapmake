import { defineErrorHandler } from "nitro";
import { getRequestURL } from "h3";

/**
 * Gestion d'erreurs centralisée :
 * - `/api/**` renvoie toujours un JSON homogène `{ error, statusCode, message, data? }` ;
 * - les pages HTML conservent le rendu d'erreur par défaut de Nitro.
 */
export default defineErrorHandler(async (error, event, { defaultHandler }) => {
  const url = getRequestURL(event);
  const status = Number(
    (error as { status?: number }).status ??
      (error as { statusCode?: number }).statusCode ??
      500,
  );
  const isApi = url.pathname.startsWith("/api/");
  const method = event.req.method || "GET";

  if (isApi) {
    if (status >= 500) {
      console.error(
        `[api error] ${method} ${url.pathname} -> ${status}`,
        error,
      );
    }
    const isHttpError =
      (error as { status?: number }).status !== undefined ||
      (error as { statusCode?: number }).statusCode !== undefined;
    const statusMessage =
      (error as { statusMessage?: string }).statusMessage || "";
    const rawMessage =
      isHttpError && status < 500 && typeof error.message === "string"
        ? error.message
        : "";
    let message =
      rawMessage ||
      statusMessage ||
      (status >= 500 ? "Erreur interne du serveur" : "Requête invalide");
    if (status >= 500) message = "Erreur interne du serveur";
    if (status === 404 && /Cannot find any route/i.test(message)) {
      message = "Ressource introuvable";
    }
    if (status === 413 && /body size exceeds/i.test(message)) {
      message = "Corps de requête trop volumineux";
    }
    const data = (error as { data?: unknown }).data;
    return Response.json(
      {
        error: true,
        statusCode: status,
        statusMessage: message,
        message,
        ...(data !== undefined ? { data } : {}),
      },
      { status, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (status >= 500) {
    console.error(`[error] ${method} ${url.pathname} -> ${status}`, error);
  }
  const fallback = await defaultHandler(error, event);
  const headers = new Headers(fallback.headers);
  if (!headers.has("Content-Type")) {
    headers.set("Content-Type", "text/html; charset=utf-8");
  }
  return new Response(
    typeof fallback.body === "string"
      ? fallback.body
      : JSON.stringify(fallback.body),
    {
      status: fallback.status ?? 500,
      ...(fallback.statusText ? { statusText: fallback.statusText } : {}),
      headers,
    },
  );
});
