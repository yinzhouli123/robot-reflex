const cache = "reflex-v15";
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(cache)
      .then((c) =>
        c.addAll(
          [
            "./",
            "index.html",
            "words.json",
            "books.json",
            "domains.json",
            "books.mjs",
            "books.svg",
            "app.js",
            "core.mjs",
            "progress.mjs",
            "learning-lines.mjs",
            "knowledge.mjs",
            "knowledge-ui.mjs",
            "pathways.mjs",
            "routes-ui.mjs",
            "knowledge.css",
            "robot-map.json",
            "ai-map.json",
            "ai-031.json",
            "AI-Assisted-Engineering-Knowledge-Map.md",
            "Robotics-Systems-Engineering-Knowledge-Map.md",
            "lesson-ui.mjs",
            "toppra.html",
            "lab.html",
            "lab.css",
            "lab.mjs",
            "lab-mark.svg",
            "reach.mjs",
            "style.css",
            "arm.svg",
            "scenes.svg",
            "icon.svg?v=4",
            "manifest.webmanifest",
            "apple-touch-icon.png",
            "192.png?v=4",
            "512.png?v=4",
            "maskable-512.png",
          ].map((url) => new Request(url, { cache: "reload" })),
        ),
      )
      .then(() => self.skipWaiting()),
  );
self.onactivate = (e) =>
  e.waitUntil(
    Promise.all([
      caches.delete("robot-words-v1"),
      caches.delete("reflex-v3"),
      caches.delete("reflex-v4"),
      caches.delete("reflex-v5"),
      caches.delete("reflex-v6"),
      caches.delete("reflex-v7"),
      caches.delete("reflex-v8"),
      caches.delete("reflex-v9"),
      caches.delete("reflex-v10"),
      caches.delete("reflex-v11"),
      caches.delete("reflex-v12"),
      caches.delete("reflex-v13"),
      caches.delete("reflex-v14"),
      caches.delete("robot-words-v2"),
      self.clients.claim(),
    ]),
  );
self.onfetch = (e) => {
  if (
    e.request.method !== "GET" ||
    !e.request.url.startsWith(self.registration.scope)
  )
    return;
  e.respondWith(
    (async () => {
      const c = await caches.open(cache);
      // A shared link may add a query. Match only the same document path.
      const key =
        e.request.mode === "navigate" ? e.request.url.split("?")[0] : e.request;
      try {
        const r = await fetch(e.request, {
          cache: "no-cache",
          signal: AbortSignal.timeout(2500),
        });
        if (r.ok) {
          await c.put(key, r.clone()).catch(() => {});
          return r;
        }
        return (await c.match(key)) || r;
      } catch {
        return (await c.match(key)) || Response.error();
      }
    })(),
  );
};
