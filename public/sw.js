// public/sw.js
const CACHE = "petfinder-offline-v1";
const OFFLINE_URL = "/offline.html";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((c) => c.add(OFFLINE_URL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  // Solo páginas. Server Actions, API, imágenes y mapa van directo a la red.
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(() => caches.match(OFFLINE_URL)),
  );
});

/* ───────────── Push: avisos de reportes nuevos ───────────── */

async function appIcon() {
  try {
    const res = await fetch("/manifest.webmanifest");
    const manifest = await res.json();
    const icons = manifest.icons ?? [];
    return icons[icons.length - 1]?.src;
  } catch {
    return undefined;
  }
}

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let data = {};
      try {
        data = event.data ? event.data.json() : {};
      } catch {
        data = { title: "Pet Finder", body: "Hay un reporte nuevo." };
      }
      const icon = await appIcon();
      await self.registration.showNotification(data.title ?? "Pet Finder", {
        body: data.body ?? "",
        icon,
        badge: icon,
        tag: data.tag ?? "pet-finder",
        data: { url: data.url ?? "/dashboard" },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url ?? "/dashboard";
  event.waitUntil(
    self.clients
      .matchAll({ type: "window", includeUncontrolled: true })
      .then((list) => {
        for (const client of list) {
          if (client.url.includes(url) && "focus" in client)
            return client.focus();
        }
        return self.clients.openWindow(url);
      }),
  );
});
