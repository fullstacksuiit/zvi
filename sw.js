// Keeps a copy of each page and file, so the installed app opens without a network.
// The files have no version in their names, so the network always comes first and the copy is only for offline use.
const CACHE = "zvi";

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.add("/")).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (event) => {
  const { request } = event;
  // The booking page, WhatsApp and calls must always be live, so the worker only handles this site's files.
  if (request.method !== "GET" || new URL(request.url).origin !== location.origin) return;
  event.respondWith(fetch(request).then((response) => {
    if (response.ok) {
      // Clone now: the page reads the body as soon as the response returns.
      const copy = response.clone();
      caches.open(CACHE).then((cache) => cache.put(request, copy));
    }
    return response;
  }).catch(() => caches.match(request)
    .then((hit) => hit || (request.mode === "navigate" ? caches.match("/") : Response.error()))));
});
