/* rapMake — service worker (PWA + notifications locales). */

const CACHE_NAME = "rapmake-static-v1";
const STATIC_DESTINATIONS = new Set(["style", "script", "font", "image"]);

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  // Jamais de cache pour l'API (données personnelles, PDF, sauvegardes).
  if (url.pathname.startsWith("/api/")) return;
  // Le HTML reste toujours servi par le réseau (pas de contenu périmé).
  if (request.mode === "navigate" || request.destination === "document") {
    return;
  }
  if (!STATIC_DESTINATIONS.has(request.destination)) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(request);
      const network = fetch(request)
        .then((response) => {
          if (response.ok) {
            cache.put(request, response.clone()).catch(() => {});
          }
          return response;
        })
        .catch(() => cached);
      return cached || network;
    }),
  );
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "SHOW_REMINDER") return;
  event.waitUntil(
    self.registration.showNotification(data.title || "Rapport du jour", {
      body:
        data.body || "Pensez à compléter votre rapport de stage aujourd'hui.",
      icon: "/icon-192.png",
      badge: "/icon-192.png",
      tag: "rapmake-daily-reminder",
      data: { url: "/dashboard" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(
    (event.notification.data && event.notification.data.url) || "/dashboard",
    self.location.origin,
  ).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((clients) => {
        for (const client of clients) {
          if ("focus" in client) {
            if ("navigate" in client && client.url !== target) {
              client.navigate(target).catch(() => {});
            }
            return client.focus();
          }
        }
        return self.clients.openWindow(target);
      }),
  );
});
