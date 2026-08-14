// Self-destroying service worker (tombstone). DO NOT DELETE.
//
// Vaelor's PWA was removed in commit 8b28875, but browsers that had already
// registered the old vite-plugin-pwa / Workbox service worker at /sw.js keep
// serving a STALE cached app shell (old logo, typography, UI) — independent of
// what Firebase Hosting deploys. Deleting the worker server-side does not help: a 404 on
// the script does not reliably unregister an installed worker.
//
// Shipping THIS file at the same /sw.js path forces every browser carrying the
// legacy registration to update to a worker whose only job is to purge all
// caches, unregister itself, and reload open tabs — permanently healing the
// stale client. New visitors never register a worker (the registration code in
// src/main.tsx is gone), so this only ever runs for legacy clients. Keep this
// file in place indefinitely so even browsers that return months later are healed.

self.addEventListener('install', () => {
  // Activate immediately rather than waiting for the old worker's tabs to close.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      // 1. Delete every Cache Storage bucket the old Workbox precache/runtime left behind.
      const cacheKeys = await caches.keys();
      await Promise.all(cacheKeys.map((key) => caches.delete(key)));

      // 2. Remove this registration entirely so no worker controls the page anymore.
      await self.registration.unregister();

      // 3. Hard-reload any open tabs so they drop the worker and fetch the live build.
      const clients = await self.clients.matchAll({ type: 'window' });
      clients.forEach((client) => client.navigate(client.url));
    })(),
  );
});
