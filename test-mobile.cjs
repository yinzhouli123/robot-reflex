// Serve only the offline manifest at the Pages project path. Shutting down
// the server also tests WebKit without blocking its service worker with CDP.
const { chromium, webkit } = require("playwright");
const assert = require("node:assert/strict"),
  fs = require("node:fs"),
  path = require("node:path"),
  http = require("node:http");
const live = process.env.ROBOT_REFLEX_URL;
const cards = require("./words.json");
const mime = {
  ".html": "text/html",
  ".js": "text/javascript",
  ".mjs": "text/javascript",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
  ".css": "text/css",
  ".json": "application/json",
  ".md": "text/markdown",
};
const assets = Array.from(
  fs
    .readFileSync(path.join(__dirname, "sw.js"), "utf8")
    .matchAll(
      /"([\w.-]+\.(?:js|mjs|css|svg|png|json|webmanifest|md|html))(?:\?v=\d+)?"/g,
    ),
  (m) => m[1],
);
async function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    const file = url.pathname.slice("/robot-reflex/".length) || "index.html";
    if (
      !url.pathname.startsWith("/robot-reflex/") ||
      (!assets.includes(file) && file !== "sw.js")
    )
      return res.writeHead(404).end();
    res.writeHead(200, {
      "Content-Type": mime[path.extname(file)],
      "Cache-Control": "no-store",
    });
    res.end(fs.readFileSync(path.join(__dirname, file)));
  });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  return {
    url: `http://127.0.0.1:${server.address().port}/robot-reflex/`,
    close() {
      if (server.listening) {
        server.close();
        server.closeAllConnections();
      }
    },
  };
}
async function test(browser, engine, width, height, colorScheme) {
  const host = live ? { url: live, close() {} } : await serve();
  const ctx = await browser.newContext({
    viewport: { width, height },
    screen: { width, height },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: "zh-CN",
    timezoneId: "Asia/Shanghai",
    colorScheme,
  });
  const errors = [];
  ctx.on("page", (p) => p.on("pageerror", (e) => errors.push(e.message)));
  ctx.setDefaultTimeout(live ? 40000 : 9000);
  let p = await ctx.newPage();
  const tap = (s) => p.locator(s).first().tap();
  const state = () => p.evaluate(() => JSON.parse(localStorage.robotStudy));
  const check = async () => {
    const metrics = await p.evaluate(() => {
      const el = document.querySelector("#submit"),
        b = el?.getBoundingClientRect();
      return {
        excess: document.documentElement.scrollWidth - innerWidth,
        covered:
          b &&
          !el.contains(
            document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2),
          ),
      };
    });
    assert.equal(metrics.excess, 0, "overflow " + p.url());
    assert(!metrics.covered, "submit button obstructed " + p.url());
  };
  try {
    await p.goto(host.url, { waitUntil: "domcontentloaded" });
    await p.waitForSelector("#submit");
    await p.waitForFunction(() => !!navigator.serviceWorker?.controller, null, {
      timeout: live ? 120000 : 15000,
    });

    const pkg = await p.evaluate(async () => {
      const { scope } = await navigator.serviceWorker.ready;
      const manifest = await (await fetch("manifest.webmanifest")).json();
      const files = [];
      for (const name of await caches.keys())
        for (const req of await (await caches.open(name)).keys())
          if (req.url.startsWith(scope))
            files.push(new URL(req.url).pathname.split("/").pop() || "./");
      return {
        scope,
        start: new URL(manifest.start_url, scope).href,
        display: manifest.display,
        files,
      };
    });
    assert.equal(pkg.scope, host.url);
    assert.equal(pkg.start, host.url);
    assert.equal(pkg.display, "standalone");
    for (const asset of ["./", ...assets])
      assert(pkg.files.includes(asset), "not cached " + asset);
    await check();
    const { readings } = await import("./readings.mjs");
    const { readingRoute } = await import("./reflex.mjs");
    const illustrations = readings.filter((c) => c.caption);
    const nav = async (active) => {
      assert.deepEqual(await p.locator("nav button span").allTextContents(), ["今日", "探索"]);
      assert.equal(await p.locator("nav [aria-current]").getAttribute("data-nav"), active);
      await check();
    };
    await nav("today");
    await tap("nav [data-nav=explore]");
    await p.waitForSelector(".scene-preview");
    assert.equal(await p.locator(".scene-preview .volume").count(), 3);
    await tap(".read-start");
    await p.waitForSelector('[data-reading="gmo"] .sketch');
    await nav("explore");
    await tap(".illustration-pager summary");
    assert.equal(illustrations.length, 8);
    assert.deepEqual(
      await p.locator(".illustration-pager details button").evaluateAll((els) => els.map((el) => el.dataset.nav)),
      illustrations.map(readingRoute),
    );
    await tap(".illustration-pager > button:last-child");
    await p.waitForSelector('[data-reading="toppra"] .sketch');
    await tap(".book-back");
    await p.waitForSelector('.read-start[data-nav="library/toppra"]');
    await tap(".read-start");
    await tap(".illustration-pager summary");
    await tap('[data-illustration][data-nav="ai/003"]');
    await p.waitForSelector('[data-reading="003"] .sketch');
    await nav("explore");
    await p.goBack();
    await p.waitForSelector('.read-start[data-nav="ai/003"]');
    await tap("nav [data-nav=today]");
    await p.waitForSelector("#submit");
    await tap("#theme");
    await tap(".hint summary");
    await p.waitForSelector(".hint[open]");
    await tap(".hint summary");
    await p.setViewportSize({ width: height, height: width });
    await check();
    await p.setViewportSize({ width, height });
    host.close();
    if (engine === "Chrome") await ctx.setOffline(true);
    const kinds = new Set();
    for (let i = 0; i < 10; i++) {
      if (await p.locator(".study").count()) await tap("#submit");
      await p.waitForSelector(".challenge");
      const q = (await state()).daily.pending;
      kinds.add(q.kind);
      const card = cards.find((c) => c.id === q.id),
        answer = ["field", "reverse"].includes(q.kind)
          ? card[q.kind].answer
          : q.id;
      if (q.ids.length === 1) await p.fill("#typed", card.term_en);
      else
        await p
          .locator(".opt")
          .nth(q.ids.findIndex((v) => (i ? v === answer : v !== answer)))
          .tap();
      await check();
      await tap("#submit");
      await p.waitForSelector(".feedback");
      await check();
      assert.equal(await p.locator(".verdict.error").count(), i ? 0 : 1);
      if (!i) {
        const saved = await state();
        await p.close();
        p = await ctx.newPage();
        await p.goto(host.url);
        await p.waitForSelector(".feedback");
        assert.deepEqual((await state()).daily, saved.daily);
        assert.equal(
          await p.evaluate(() =>
            document.documentElement.classList.contains("dark"),
          ),
          colorScheme === "light",
        );
        await tap(".theory summary");
        assert((await p.innerText(".feedback")).includes(card.example));
      }
      await tap("#submit");
    }
    await p.waitForSelector(".finish");
    assert((await p.innerText(".finish")).includes("9 / 10"));
    assert.equal(kinds.size, 7);
    const completed = await state();
    assert.equal(completed.days.length, 1);
    assert(completed.p[completed.daily.ids[0]].wrong);
    await tap("nav [data-nav=explore]");
    await p.waitForSelector(".bookshelf");
    await check();
    await tap('[data-nav="books"]');
    await p.waitForSelector(".shelf-group");
    assert.equal(await p.locator(".volume").count(), 13);
    await tap(".field-guide summary");
    assert.equal(await p.locator(".field-guide button").count(), 45);
    await tap('.field-guide button[data-nav="library/leso"]');
    await p.waitForSelector('[data-reading="leso"] .insight-box');
    await tap(".book-back");
    await p.waitForSelector(".field-guide[open]");
    await tap(".book-back");
    await p.waitForSelector('.read-start[data-nav="library/leso"]');
    await p.fill(".search input", "TOPPRA");
    await tap(".search-results .read-jump");
    await p.waitForSelector('[data-reading="toppra"]');
    await check();
    await tap(".book-back");
    await p.waitForSelector(".search-results .read-jump");
    assert.equal(await p.inputValue(".search input"), "TOPPRA");
    await p.fill(".search input", "");
    await tap('[data-nav="book/collision"]');
    await tap("[data-book-tab=concepts]");
    await tap(".point-row");
    await p.waitForSelector("[data-topic]");
    if (!(await p.isVisible("#show-back"))) await tap(".topic-practice summary");
    await tap("#show-back");
    await tap("#self-check");
    await tap(".map-up .book-back");
    await p.waitForSelector(".point-row .checked");
    await tap("[data-book-tab=cases]");
    await tap(".case-link");
    await tap("[data-respond]");
    await p.waitForSelector(".check-status");
    await p.goBack();
    await p.waitForSelector("[data-book-tab=cases][aria-pressed=true]");
    await tap("#streak");
    await tap("[data-nav=map]");
    await tap('[data-filter="2"]');
    await tap('[data-nav="branch/timestamp"]');
    await tap(".round-head .back");
    await p.waitForSelector('[data-filter="2"][aria-pressed=true]');
    await check();
    await tap("nav [data-nav=explore]");
    await tap("[data-nav=ai]");
    await tap(".featured-topic");
    if (!(await p.isVisible("#reply"))) await tap(".topic-practice summary");
    await p.fill("#reply", "先明确停止条件。");
    await tap("#show-back");
    await p.reload();
    // Remote data can finish loading after the document. A saved reply opens
    // the practice section itself, so an early tap would close it again.
    await p.waitForSelector("#reply");
    assert.equal(await p.inputValue("#reply"), "先明确停止条件。");
    await check();
    const savedAI = () => p.evaluate(() => localStorage["reflex.knowledge.v1"]);
    const beforeReading = await savedAI();
    for (const item of illustrations) {
      await p.goto(host.url + "handbook.html#" + item.id);
      await p.waitForSelector(`[data-reading="${item.id}"] .sketch`);
      assert.equal(p.url(), host.url + "#" + readingRoute(item));
      await nav("explore");
    }
    await p.goto(host.url + "handbook.html#S03");
    await p.waitForSelector(".read-evidence");
    await nav("explore");
    await tap("nav [data-nav=explore]");
    await tap('.plan-jump[data-nav=domains]');
    await p.waitForSelector(".robot-area");
    const areas = require("./domains.json");
    assert.deepEqual(await p.locator(".robot-area summary b").allTextContents(), areas.map((a) => a.title));
    assert.equal(await p.locator(".robot-area[open]").count(), 0);
    const robotLinks = await p.locator(".robot-area .domain-item").evaluateAll((els) => els.map((el) => el.dataset.nav));
    assert.deepEqual(robotLinks, areas.flatMap((a) => a.domains.map((m) => "domains/" + m.id)));
    const robotArticles = areas.flatMap((a) => a.domains.flatMap((m) => m.items.map((i) => "domains/" + i.id)))
      .concat(cards.map((c) => "library/" + c.id));
    assert.equal(robotArticles.length, 263);
    assert.deepEqual(robotArticles.sort(), readings.filter((r) => r.domain === "机器人").map(readingRoute).sort());
    await check();
    await p.selectOption(".area-filter", "P1");
    await tap('.robot-area[data-area="感知与定位"] > summary');
    await tap('[data-nav="domains/navigation"]');
    await p.waitForSelector(".module-priority");
    await tap(".map-up .book-back");
    await p.waitForSelector('.robot-area[data-area="感知与定位"][open]');
    assert.equal(await p.inputValue(".area-filter"), "P1");
    await p.selectOption(".area-filter", "全部");
    await p.fill(".map-home input", "R050");
    await tap('[data-nav="domains/R050"]');
    await p.waitForSelector('[data-reading="R050"]');
    await tap(".reading .read-more summary");
    assert.match(await p.innerText(".reading"), /14 cm/);
    await check();
    await p.goBack();
    await p.waitForSelector('.map-home [data-nav="domains/R050"]');
    assert.equal(await p.inputValue(".map-home input"), "R050");
    await p.fill(".map-home input", "");
    await p.waitForSelector('.robot-area[data-area="感知与定位"][open]');
    await tap("nav [data-nav=explore]");
    await tap(".plan-jump[data-nav=ai]");
    await p.waitForSelector(".map-home");
    assert.equal(await p.locator(".domain-item").count(), 10);
    await p.fill(".map-home input", "LLM");
    await tap('[data-nav="ai/001"]');
    await p.waitForSelector('[data-reading="001"]');
    await tap(".reading .read-more summary");
    await check();
    await tap(".topic-practice summary");
    await p.waitForSelector("#self-check");
    assert.equal(await p.locator("#show-back, .pending").count(), 0);

    // Walk every reading on the narrowest local profile and on both live engines.
    if (live || width === 320 || width === 360) {
      assert.equal(readings.length, 367);
      for (const { id, domain, question, how } of readings) {
        const area = domain === "AI 辅助工程" ? "ai" : id.startsWith("R") ? "domains" : "library";
        await p.goto(host.url + "#" + area + "/" + id);
        await p.waitForSelector(`[data-reading="${id}"] .insight-box`);
        const view = await p.locator(".reading").evaluate((el) => {
          el.querySelector("details").open = true;
          return {
            title: el.querySelector("h1").textContent,
            body: el.innerText,
            overflow: document.documentElement.scrollWidth - innerWidth,
          };
        });
        assert.equal(view.title, question, id);
        assert.ok(view.body.includes(how), id);
        assert.doesNotMatch(view.body, /待补充|查看背面|undefined/);
        assert.equal(view.overflow, 0, id);
      }
      console.log(engine, width, "367 篇正文、展开验证和手机宽度通过");
    }
    assert.equal(await savedAI(), beforeReading);
    for (const file of ["lab.html", "toppra.html"]) {
      await p.goto(host.url + file);
      await tap(file === "lab.html" ? "[data-value=yes]" : ".answers button");
      await tap("#confirm");
      await p.waitForSelector(file === "lab.html" ? "#offset" : "#play");
      await check();
    }
    await tap("#return-app");
    await p.waitForSelector(".bookshelf");
    await p.goto(host.url + "#domains/R018");
    await p.waitForSelector('[data-reading="R018"]');
    await tap(".topic-practice summary");
    await tap("#show-back");
    await tap('a[href="toppra.html"]');
    await tap("#return-app");
    await p.waitForSelector('[data-topic="robot:R018"]');
    await p.goto(host.url + "?from=share#today");
    await p.waitForSelector(".finish");
    assert.deepEqual((await state()).daily, completed.daily);
    assert.deepEqual(errors, []);
    console.log(
      engine,
      width,
      height,
      colorScheme,
      live ? (engine === "Chrome" ? "线上转离线" : "线上") : "服务器已关闭",
      "触屏、横竖屏、日练、关页重开、搜索、词本、地图、AI、实验通过",
    );
  } catch (e) {
    console.error(
      engine,
      width,
      p.url(),
      errors,
      await p
        .locator("main")
        .first()
        .innerText({ timeout: 800 })
        .then((t) => t.slice(0, 90))
        .catch(() => ""),
    );
    throw e;
  } finally {
    host.close();
    await ctx.close();
  }
}
(async () => {
  for (const [engine, browserType, profiles] of [
    [
      "WebKit",
      webkit,
      [
        [390, 844, "light"],
        [320, 568, "dark"],
        [430, 932, "dark"],
      ],
    ],
    [
      "Chrome",
      chromium,
      [
        [360, 740, "dark"],
        [412, 915, "light"],
        [375, 667, "light"],
      ],
    ],
  ]) {
    if (process.env.MOBILE_ENGINE && engine !== process.env.MOBILE_ENGINE)
      continue;
    const browser = await browserType.launch(
      browserType === chromium ? { channel: "chrome" } : {},
    );
    try {
      for (const profile of live || process.argv.includes("--quick")
        ? profiles.slice(0, 1)
        : profiles)
        await test(browser, engine, ...profile);
    } catch (e) {
      console.error(e);
      process.exitCode = 1;
    } finally {
      await browser.close();
    }
  }
})();
