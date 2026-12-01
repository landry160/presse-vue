// Travailleur de service de Presse-Vue : l'app s'ouvre hors ligne après une première visite.
// - Pages : réseau d'abord, copie en cache en secours.
// - Fichiers du build (/_next/static, noms uniques) et moteur de lecture du texte (/ocr) : cache d'abord.
// - Le reste du site : cache tout de suite, mise à jour en arrière-plan.
const CACHE = "presse-vue-v1";
const SCOPE = self.registration.scope;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.add(new Request(SCOPE, { cache: "reload" }))).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

// La page envoie la liste de ce qu'elle a déjà chargé : tout est en cache dès la première visite
self.addEventListener("message", (e) => {
  if (e.data?.type !== "precache" || !Array.isArray(e.data.urls)) return;
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(e.data.urls.map((u) => c.add(u).catch(() => {})))));
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || req.headers.has("range")) return;

  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy));
      return res;
    }).catch(async () => (await caches.match(req, { ignoreSearch: true })) || (await caches.match(SCOPE)) || Response.error()));
    return;
  }

  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(req);
    const immutable = url.pathname.includes("/_next/static/") || url.pathname.includes("/ocr/");
    if (hit && immutable) return hit;
    const net = fetch(req).then((res) => {
      if (res.ok && res.type === "basic") cache.put(req, res.clone());
      return res;
    });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
});
