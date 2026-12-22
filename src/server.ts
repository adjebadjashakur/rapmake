import {
  createStartHandler,
  defaultStreamHandler,
} from "@tanstack/react-start/server";
import { createServerEntry } from "@tanstack/react-start/server-entry";

const handler = createStartHandler(defaultStreamHandler);

export default createServerEntry({
  fetch(request) {
    const { pathname } = new URL(request.url);
    // Les routes API existantes sont servies par Nitro ; une route `/api/*`
    // inconnue doit renvoyer un JSON homogène plutôt que la page 404 HTML.
    if (pathname === "/api" || pathname.startsWith("/api/")) {
      return Response.json(
        {
          error: true,
          statusCode: 404,
          statusMessage: "Ressource introuvable",
          message: "Ressource introuvable",
        },
        { status: 404, headers: { "Cache-Control": "no-store" } },
      );
    }
    return handler(request);
  },
});
