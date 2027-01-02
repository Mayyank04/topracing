// Top Racing 5.3 (Project Precision Drive) — Safe Network-First Versioned Service Worker
// Prevents stale cached HTML/JS/CSS builds while caching immutable fonts, GLB models & card art.

const CACHE_VERSION = "topracing-v5.3.0";
const IMMUTABLE_PATH_RE = /^\/(?:fonts\/.+\.woff2|assets\/(?:models\/.+\.glb|cards\/.+\.webp|icons\/.+\.png))$/i;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((k) => k !== CACHE_VERSION).map((k) => caches.delete(k)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (
    url.pathname.startsWith("/room/") ||
    url.pathname === "/health" ||
    url.pathname === "/matchmake"
  ) {
    return;
  }

  // Immutable binary assets (GLBs, WOFF2 fonts, card WebP, icons): cache-first with versioned purge on upgrade
  if (IMMUTABLE_PATH_RE.test(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_VERSION).then((cache) =>
        cache.match(req).then((cached) => {
          if (cached) return cached;
          return fetch(req).then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          });
        }),
      ),
    );
    return;
  }

  // HTML, JS, CSS, manifest: strictly network-first so players NEVER get stuck on a stale build
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok && (url.pathname === "/" || /\.(?:html|js|css|webmanifest)$/i.test(url.pathname))) {
          const clone = res.clone();
          caches.open(CACHE_VERSION).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req)),
  );
});
