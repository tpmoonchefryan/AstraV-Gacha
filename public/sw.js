const APP_CACHE_PREFIX = "astrav-app-";
const CONTENT_CACHE = "astrav-content-v2";

const APP_VERSION = "__ASTRAV_APP_VERSION__";
const APP_CACHE = APP_CACHE_PREFIX + APP_VERSION;

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const res = await fetch("/sw-manifest.json", { cache: "no-store" });
    if (!res.ok) throw new Error("Shell manifest unavailable");
    const manifest = await res.clone().json();
    if (manifest.appVersion !== APP_VERSION) throw new Error("Shell version changed during install");
    const appCache = await caches.open(APP_CACHE);
    await appCache.addAll(manifest.shellAssets.map(url => new Request(url, { cache: "reload" })));
    await appCache.put("/sw-manifest.json", res);
    const indexRequest = new Request(manifest.contentIndexPath, { cache: "reload" });
    const contentCache = await caches.open(CONTENT_CACHE);
    const indexResponse = await fetch(indexRequest);
    if (!indexResponse.ok) throw new Error("Content index unavailable");
    const hash = await crypto.subtle.digest("SHA-256", await indexResponse.clone().arrayBuffer());
    const hex = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("");
    if (hex !== manifest.indexSha256) throw new Error("Content changed during installation");
    await contentCache.put(indexRequest, indexResponse);
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const previous = (await caches.keys()).filter(key => key.startsWith(APP_CACHE_PREFIX) && key !== APP_CACHE);
    // An open tab can still reference assets from the preceding release.
    await Promise.all(previous.slice(0, -1).map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

async function handleNavigate(request) {
  try {
    return await fetch(request);
  } catch {
    const cached = await (await caches.open(APP_CACHE)).match("/index.html");
    return cached || new Response("Offline", { status: 503 });
  }
}

async function handleNetworkFirstContentIndex(request) {
  const cache = await caches.open(CONTENT_CACHE);
  try {
    const netRes = await fetch(request, { cache: "no-store" });
    if (netRes && netRes.ok) {
      await cache.put("/content/index.json", netRes.clone());
    }
    return netRes;
  } catch {
    const cached = await cache.match("/content/index.json");
    if (cached) return cached;
    return new Response(JSON.stringify({ offline: true }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
}

async function handleVersionedContent(request) {
  const cache = await caches.open(CONTENT_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  try {
    const netRes = await fetch(request);
    if (netRes && netRes.ok) {
      await cache.put(request, netRes.clone());
    }
    return netRes;
  } catch {
    return new Response(JSON.stringify({ offline: true }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
}

async function handleCacheFirstAsset(request) {
  const cache = await caches.open(APP_CACHE);
  // Assets are identical for all same-origin request modes, including CORS font and module requests.
  const cached = await cache.match(request, { ignoreVary: true });
  if (cached) return cached;
  if (new URL(request.url).pathname.startsWith("/assets/")) {
    const prior = await caches.match(request, { ignoreVary: true });
    if (prior) return prior;
  }

  try {
    const netRes = await fetch(request);
    if (netRes && netRes.ok) {
      await cache.put(request, netRes.clone());
    }
    return netRes;
  } catch {
    return new Response("Offline Asset Missing", { status: 503 });
  }
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigate(request));
    return;
  }

  if (url.pathname === "/content/index.json") {
    event.respondWith(handleNetworkFirstContentIndex(request));
    return;
  }

  if (/^\/content\/v[^/]+\//.test(url.pathname)) {
    event.respondWith(handleVersionedContent(request));
    return;
  }

  if (
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/manifest.webmanifest" ||
    url.pathname === "/sw-manifest.json"
  ) {
    event.respondWith(handleCacheFirstAsset(request));
    return;
  }
});
