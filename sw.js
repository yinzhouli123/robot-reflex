const resources = [
  "./",
  "192.png",
  "512.png",
  "AI-Assisted-Engineering-Knowledge-Map.md",
  "Robotics-Systems-Engineering-Knowledge-Map.md",
  "ai-031.json",
  "ai-map.json",
  "app.js",
  "apple-touch-icon.png",
  "arm.svg",
  "books.json",
  "books.mjs",
  "books.svg",
  "core.mjs",
  "domains.json",
  "figures.mjs",
  "handbook.css",
  "handbook.html",
  "icon.svg",
  "index.html",
  "knowledge-ui.mjs",
  "knowledge.css",
  "knowledge.mjs",
  "lab-mark.svg",
  "lab.css",
  "lab.html",
  "lab.mjs",
  "learning-lines.mjs",
  "lesson-ui.mjs",
  "manifest.webmanifest",
  "maskable-512.png",
  "pathways.mjs",
  "plates.mjs",
  "progress.mjs",
  "reach.mjs",
  "readings.mjs",
  "reflex.css",
  "reflex.mjs",
  "robot-map.json",
  "routes-ui.mjs",
  "scenes.svg",
  "style.css",
  "toppra.html",
  "words.json",
];
const prefix = "rr-blue:" + self.registration.scope + ":";
const current = prefix + "9c98af8dcf01";
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const bucket = await caches.open(current);
      await bucket.addAll(
        resources.map(
          (f) =>
            new Request(new URL(f, self.registration.scope), {
              cache: "reload",
            }),
        ),
      );
      await self.skipWaiting();
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys())
        if (name.startsWith(prefix) && name !== current)
          await caches.delete(name);
      // Retire the legacy cache only if it belongs to this project.
      if (await caches.has("reflex-v15")) {
        const old = await caches.open("reflex-v15");
        if (await old.match(new URL("app.js", self.registration.scope).href))
          await caches.delete("reflex-v15");
      }
      await self.clients.claim();
    })(),
  ),
);
const known = new Set(
  resources.map((f) => new URL(f, self.registration.scope).href),
);
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  url.hash = "";
  if (!known.has(url.href)) return;
  event.respondWith(
    (async () => {
      const bucket = await caches.open(current);
      // Content-only updates to the JSON library do not require a new app version.
      if (url.pathname.endsWith(".json")) {
        try {
          const fresh = await fetch(url.href, {
            cache: "no-cache",
            signal: AbortSignal.timeout(2300),
          });
          if (fresh.ok) {
            await fresh.clone().json();
            await bucket.put(url.href, fresh.clone()).catch(() => {});
            return fresh;
          }
        } catch {}
      }
      const saved = await bucket.match(url.href);
      return saved || fetch(event.request);
    })(),
  );
});
