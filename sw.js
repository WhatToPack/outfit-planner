const CACHE_NAME = "outfit-planner-cache";
const APP_SHELL = [
  "./",
  "./index.html",
  "./privacy.html",
  "./declined.html",
  "./css/style.css",
  "./css/privacy.css",
  "./css/declined.css",
  "./js/app.js",
  "./js/privacy.js",
  "./js/declined.js",
  "./manifest.json",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (
    req.method !== "GET" ||
    new URL(req.url).origin !== self.location.origin
  ) {
    return;
  }
  event.respondWith(
    fetch(req, { cache: "no-cache" })
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
        return res;
      })
      .catch(() => caches.match(req)),
  );
});
