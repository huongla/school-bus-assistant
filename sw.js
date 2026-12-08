const CACHE_NAME = "ecourse-bus-assistant-v4";

const PRECACHE_ASSETS = [
  "./",
  "./styles.css",
  "./app.js",
  "./manifest.webmanifest",
  "./assets/ecourse-bus.png",
  "./assets/ecourse-goals.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-192.png",
  "./icons/icon-maskable-512.png",
  "./icons/apple-touch-icon.png",
  "./data/curriculum-index.json",
  "./data/level-1.json",
  "./data/level-2.json",
  "./data/level-3.json",
  "./data/level-4.json",
  "./data/curriculum-addons.json"
];

async function cleanResponse(res) {
  if (!res || !res.redirected) return res;
  const buf = await res.arrayBuffer();
  return new Response(buf, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers
  });
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await Promise.all(
        PRECACHE_ASSETS.map(async (assetUrl) => {
          const res = await fetch(assetUrl, { cache: "no-cache" });
          if (res && res.ok) {
            const clean = await cleanResponse(res.clone());
            await cache.put(assetUrl, clean);
          }
        })
      );
    })
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin || url.pathname.startsWith("/__/")) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res && res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put("./", copy));
          }
          return res;
        })
        .catch(() => caches.match("./"))
    );
    return;
  }

  const isImage =
    url.pathname.includes("/assets/") ||
    url.pathname.includes("/icons/") ||
    /\.(png|jpg|jpeg|webp|svg|ico)$/i.test(url.pathname);

  if (isImage) {
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ||
          fetch(request).then((res) => {
            if (res && res.ok && !res.redirected) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return res;
          })
      )
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res && res.ok && !res.redirected) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return res;
      })
      .catch(() => caches.match(request))
  );
});
