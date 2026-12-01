// Travailleur de service de Presse-Vue : l'app s'ouvre et fonctionne hors ligne après une première visite.
// Au build, scripts/sw-manifeste.mjs remplace CACHE, MOTEURS et PRECACHE (voir « postbuild »).
// - Fichiers du site : tous mis en cache à l'installation (y compris ce qui se charge à la demande).
// - Moteurs (/ocr/<version>, /pdf/<version>) : gardés à part, en cache au premier usage.
// - Pages : réseau d'abord, copie en cache en secours.
const CACHE = "presse-vue-dev";
const MOTEURS = "presse-vue-moteurs-dev";
const PRECACHE = [];
const SCOPE = self.registration.scope;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => Promise.all(
    [SCOPE, ...PRECACHE.map((p) => new URL(p, SCOPE).href)].map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => {})),
  )));
  self.skipWaiting();
});

// Les caches des versions précédentes sont supprimés : le stockage ne grossit pas à chaque publication
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE && k !== MOTEURS) await caches.delete(k);
    await self.clients.claim();
  })());
});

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

  const moteur = /\/(ocr|pdf)\/\d/.test(url.pathname);
  e.respondWith((async () => {
    const cache = await caches.open(moteur ? MOTEURS : CACHE);
    const hit = await cache.match(req);
    // Noms uniques (fichiers du build, moteurs versionnés) : le cache suffit
    if (hit && (moteur || url.pathname.includes("/_next/static/"))) return hit;
    const net = fetch(req).then((res) => {
      if (res.ok && res.type === "basic") cache.put(req, res.clone());
      return res;
    });
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  })());
});
