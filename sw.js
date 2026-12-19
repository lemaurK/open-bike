// Network first, cache as the offline fallback, so a push shows up on the next open.
// Bump VERSION when the list of files changes.
const VERSION = "ride-v2";
const FILES = ["./", "index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(FILES.map(f => new Request(f, {cache: "reload"}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith("ride-") && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const key = url.origin + url.pathname;
  const network = fetch(key, {cache: "no-cache"}).then(async r => {
    if (r.ok) await (await caches.open(VERSION)).put(key, r.clone());
    return r;
  });
  e.waitUntil(network.catch(() => {}));
  e.respondWith((async () => {
    const slow = new Promise(ok => setTimeout(ok, 4000)); // weak Wi-Fi: stop waiting
    const r = await Promise.race([network, slow]).catch(() => null);
    return r || (await caches.match(key)) || network;
  })());
});
