// Kein Service Worker im Connector-Betrieb: Der Cache gehörte zur
// veröffentlichten Seite (asset-manifest.json mit Build-Hashes). Ohne ihn
// liefert der Connector immer den aktuellen Stand, und die Installation
// scheitert nicht bei jedem Laden.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => {
  e.waitUntil(
    (async () => {
      try {
        for (const name of await caches.keys()) await caches.delete(name);
      } catch {}
      try { await self.registration.unregister(); } catch {}
    })()
  );
});
