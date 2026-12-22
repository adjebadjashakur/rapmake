/**
 * PWA et notifications : enregistrement du service worker en production
 * uniquement (pour ne pas mettre en cache les modules Vite en développement).
 */

export function registerServiceWorker(): void {
  if (
    !import.meta.env.PROD ||
    typeof window === "undefined" ||
    !("serviceWorker" in navigator)
  ) {
    return;
  }
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("Service worker non enregistré :", error);
    });
  });
}

/** Affiche une notification système via le service worker si disponible. */
export async function showLocalNotification(
  title: string,
  options: NotificationOptions = {},
): Promise<boolean> {
  if (
    typeof window === "undefined" ||
    !("Notification" in window) ||
    Notification.permission !== "granted"
  ) {
    return false;
  }
  if ("serviceWorker" in navigator) {
    try {
      const registration = await navigator.serviceWorker.getRegistration();
      if (registration) {
        await registration.showNotification(title, {
          icon: "/icon-192.png",
          badge: "/icon-192.png",
          ...options,
        });
        return true;
      }
    } catch (error) {
      console.warn("Notification via service worker impossible :", error);
    }
  }
  try {
    new Notification(title, options);
    return true;
  } catch {
    return false;
  }
}
