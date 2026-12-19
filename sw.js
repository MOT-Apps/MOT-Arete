/* MOT Arete service worker: makes the app work fully offline, and picks up
   a new version on this launch instead of staying on a stale cache.
   - On install, caches every app file.
   - index.html, app.js and sw.js (and navigations) are network-first, with
     cache: "no-store", so a live deploy is used when there is a signal.
   - Other files stay cache-first with a background refresh.
   - The page calls registration.update() on launch and when the app is
     shown again. A waiting worker is offered as "New version ready – tap
     to update"; that message is SKIP_WAITING. Activate claims clients and
     deletes old caches.
   - Bump CACHE when files change so old caches are cleared. */
const CACHE = "mot-arete-v1.4.0";
const FILES = ["./", "./index.html", "./styles.css", "./quotes.js", "./app.js", "./manifest.json",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/icon-maskable-512.png", "./icons/apple-touch-icon.png", "./icons/favicon-32.png",
  "./assets/videos/x-deadlift-barbell.mp4", "./assets/videos/x-kettlebell-swing-two-hand.mp4",
  "./assets/videos/x-overhead-squat-barbell.mp4", "./assets/videos/x-pistol-squat.mp4",
  "./assets/videos/x-power-clean-barbell.mp4",
  "./assets/videos/x-hip-rotations-deep-hip-flexion.mp4", "./assets/videos/x-ql-stretch.mp4",
  "./assets/videos/x-squat-reach.mp4", "./assets/videos/x-deep-squat-with-hamstring-stretch.mp4",
  "./assets/videos/x-hip-flexor-stretch-lunge-shift.mp4"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

function isShellRequest(req) {
  if (req.mode === "navigate") return true;
  const p = new URL(req.url).pathname;
  return /(?:^|\/)(index\.html|app\.js|sw\.js)$/.test(p) || /\/mot-arete\/?$/.test(p);
}

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return; // only our own files
  if (isShellRequest(req)) {
    e.respondWith((async () => {
      try {
        const fresh = await fetch(req, { cache: "no-store" });
        if (fresh && fresh.ok) {
          const c = await caches.open(CACHE);
          try { await c.put(req, fresh.clone()); } catch (err) { /* ignore quota */ }
          return fresh;
        }
      } catch (err) { /* offline: use the cache */ }
      const c = await caches.open(CACHE);
      const hit = await c.match(req, { ignoreSearch: true }) || (req.mode === "navigate" ? await c.match("./index.html") : null);
      return hit || new Response("Offline", { status: 503 });
    })());
    return;
  }
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true });
    const fresh = fetch(req).then((res) => { if (res && res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
    return hit || (await fresh) || new Response("Offline", { status: 503 });
  }));
});
