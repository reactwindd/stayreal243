// Minimal Service Worker enabling Chrome PWA installation without caching sensitive admin/receipt responses.
self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", () => {
  // Network pass-through so Neon DB and private R2 pre-signed URLs are always live.
});
