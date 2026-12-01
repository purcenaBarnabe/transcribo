const appCache = "__TRANSCRIBO_CACHE__";
const initialFiles = "__TRANSCRIBO_FILES__";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(appCache).then((cache) => cache.addAll(initialFiles)),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter(
            (key) => key.startsWith("transcribo-app-") && key !== appCache,
          )
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (request.mode === "navigate" && url.origin === self.location.origin) {
    event.respondWith(
      fetch(request).catch(
        async () =>
          (await caches.match("/", { cacheName: appCache })) ??
          Response.error(),
      ),
    );
    return;
  }
  const localAsset =
    url.origin === self.location.origin &&
    (url.pathname.startsWith("/assets/") ||
      url.pathname === "/icon.svg" ||
      url.pathname === "/purcena-icon.png");
  const asyncify =
    url.origin === "https://cdn.jsdelivr.net" &&
    url.pathname.endsWith("/ort-wasm-simd-threaded.asyncify.wasm");
  if (!localAsset && !asyncify) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(appCache);
      const cached = await cache.match(request, { ignoreVary: true });
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok && response.status === 200) {
        await cache.put(request, response.clone()).catch(() => {});
      }
      return response;
    })(),
  );
});
