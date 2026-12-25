const STATIC_CACHE = "athar-pwa-static-v1";
const PAGE_CACHE = "athar-pwa-public-v1";
const OFFLINE_PAGE = "/offline.html";
const STATIC_ASSETS = [
  OFFLINE_PAGE,
  "/manifest.json",
  "/brand/athar-icon.svg",
  "/brand/athar-icon-192.png",
  "/brand/athar-icon-512.png",
  "/brand/athar-monochrome.svg",
];
const ALLOWED_CACHES = new Set([STATIC_CACHE, PAGE_CACHE]);

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then(async (cache) => {
      await cache.addAll(STATIC_ASSETS);
      await self.skipWaiting();
    }),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then(async (keys) => {
      await Promise.all(
        keys
          .filter((key) => key.startsWith("athar-pwa-") && !ALLOWED_CACHES.has(key))
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    }),
  );
});

function isPublicStaticAsset(pathname) {
  return (
    pathname.startsWith("/_next/static/") ||
    STATIC_ASSETS.includes(pathname)
  );
}

function mayCache(response) {
  const cacheControl = response.headers.get("Cache-Control") || "";
  return (
    response.ok &&
    response.type === "basic" &&
    !/\b(?:private|no-store)\b/i.test(cacheControl)
  );
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }

  const response = await fetch(request);
  if (mayCache(response)) {
    await cache.put(request, response.clone());
  }
  return response;
}

async function networkFirstNavigation(request) {
  let response;
  try {
    response = await fetch(request);
  } catch {
    const url = new URL(request.url);
    if (url.pathname === "/") {
      const pageCache = await caches.open(PAGE_CACHE);
      const cachedRoot = await pageCache.match(new URL("/", self.location.origin).href);
      if (cachedRoot) {
        return cachedRoot;
      }
    }
    return caches.match(OFFLINE_PAGE);
  }

  const url = new URL(request.url);
  if (url.pathname === "/" && !url.search && mayCache(response)) {
    const pageCache = await caches.open(PAGE_CACHE);
    await pageCache.put(new URL("/", self.location.origin).href, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") {
    return;
  }

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(networkFirstNavigation(request));
    return;
  }

  if (isPublicStaticAsset(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
});
