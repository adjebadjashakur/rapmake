import { definePlugin } from "nitro";

/** Journalisation simple des requêtes API (méthode, route, statut, durée). */
export default definePlugin((nitro) => {
  const startedAt = new WeakMap<object, number>();

  nitro.hooks.hook("request", (event) => {
    startedAt.set(event, Date.now());
  });

  nitro.hooks.hook("response", (res, event) => {
    const url = new URL(event.req.url);
    if (!url.pathname.startsWith("/api/")) return;
    const started = startedAt.get(event) ?? Date.now();
    console.log(
      `[api] ${event.req.method} ${url.pathname} ${res.status} ${Date.now() - started}ms`,
    );
  });
});
