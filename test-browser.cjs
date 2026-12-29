// Optional smoke test. Run against an isolated local server, in a new browser profile.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const cards = require("./words.json");
const base = process.env.ROBOT_REFLEX_URL || "http://127.0.0.1:8316/";
const card = (id) => cards.find((w) => w.id === id);
const errors = [];
async function open(browser, width, height, hash = "") {
  const page = await browser.newPage({
    viewport: { width, height },
    locale: "zh-CN",
    timezoneId: "Asia/Shanghai",
  });
  page.setDefaultTimeout(12000);
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async (text) => (window.testText = text) },
      configurable: true,
    });
  });
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + hash);
  await page.waitForSelector("nav button");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller != null);
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForSelector("nav button");
  assert.match(await page.title(), /^Robot Reflex 反射弧/);
  assert.equal(
    (await page.textContent(".wordmark")).trim(),
    "Robot Reflex 反射弧",
  );
  assert(
    await page.locator(".logo img").evaluate((img) => img.naturalWidth > 0),
  );
  const offlineBrand = await page.evaluate(async () => {
    const manifest = await (
      await fetch(document.querySelector("link[rel=manifest]").href)
    ).json();
    const icons = [
      ...manifest.icons,
      ...Array.from(
        document.querySelectorAll("link[rel=apple-touch-icon],link[rel=icon]"),
        (el) => ({ src: el.href, sizes: el.sizes.value || "48x48" }),
      ),
    ];
    for (const icon of icons) {
      const img = new Image();
      img.src = icon.src;
      await img.decode();
      if (img.naturalWidth + "x" + img.naturalHeight !== icon.sizes)
        throw Error("Unexpected icon dimensions for " + icon.src);
    }
    return [manifest.name, manifest.short_name];
  });
  assert.deepEqual(offlineBrand, ["Robot Reflex 反射弧", "Robot Reflex"]);
  return page;
}
const state = (page) =>
  page.evaluate(() => JSON.parse(localStorage.robotStudy));
const fits = async (page) => {
  const metrics = await page.evaluate(() => {
    const nav = document.querySelector("nav"),
      button = document.querySelector("#submit");
    const gap =
      button && getComputedStyle(nav).position === "fixed"
        ? nav.getBoundingClientRect().top -
          button.getBoundingClientRect().bottom
        : 0;
    return {
      gap,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    };
  });
  assert.equal(
    metrics.overflow,
    0,
    "Horizontal overflow " + JSON.stringify(metrics),
  );
  assert(
    metrics.gap >= -1,
    "Submit covered by bottom nav " + JSON.stringify(metrics),
  );
};

async function jump(page, area) {
  const local = ["records", "wrong", "map", "paused"].includes(area);
  await page.click(local ? "#streak" : "nav [data-nav=explore]");
  await page.waitForSelector(local ? ".mastery" : ".bookshelf");
  if (["records", "explore"].includes(area)) return;
  await page.click(`main [data-nav="${area}"]`);
  await page.waitForSelector(
    {
      map: ".filters",
      wrong: ".list",
      library: "#add",
      ai: ".map-home",
      domains: ".robot-area",
      books: ".shelf-group",
      paused: ".list",
    }[area],
  );
  await page.waitForFunction((area) => location.hash === "#" + area, area);
  if (area === "domains") {
    assert.equal(await page.locator(".robot-area").count(), 6);
    assert.equal(await page.locator(".robot-area[open]").count(), 0);
  }
}

async function graded(page, key, correct) {
  if (await page.locator(".study").count()) await page.click("#submit");
  const data = await state(page);
  const before = (data[key] || data.bookRounds[key]).pending,
    w = card(before.id);
  const right = ["reverse", "field"].includes(before.kind)
    ? w[before.kind].answer
    : w.id;
  const j = before.ids.findIndex((v) => (correct ? v === right : v !== right));
  assert(j >= 0);
  assert(await page.isDisabled("#submit"));
  await fits(page);
  const option = page.locator(".opt").nth(j);
  if (before.kind === "field") {
    assert((await page.textContent(".prompt")).includes(w.field.question));
    const readout = (await page.textContent(".given")).replace(/[，。\s]/g, "");
    assert.equal(readout, w.field.given.replace(/[，。\s]/g, ""));
    assert(
      (await option.textContent()).includes(w.field.choices[before.ids[j]]),
    );
  }
  if (before.kind === "reverse") {
    assert(
      (await option.textContent()).includes(
        w.reverse.choices[before.ids[j]].text,
      ),
    );
    assert((await page.textContent(".prompt")).includes(w.reverse.question));
  }
  // On graph questions the signal chart replaces the decorative scene at all sizes.
  if (before.kind === "field" && w.field.plot) {
    const chart = page.locator(".trace svg");
    const dim = await chart.boundingBox();
    assert(
      dim?.width >= 200 && dim.height >= 70,
      `${before.id} plot not visible`,
    );
    const data = w.field.plot;
    assert.equal(
      await page
        .locator(data.type === "period" ? ".trace .sample" : ".trace .dot")
        .count(),
      data.values.length,
    );
  }
  if (before.kind === "field" && w.field?.plot) {
    assert.equal(await page.locator(".story .art:visible").count(), 0);
  } else {
    await page.waitForSelector(".story .art", { state: "visible" });
  }
  if (await page.locator(".story .art").isVisible()) {
    await page
      .waitForFunction(() => {
        const el = document.querySelector(".story .art");
        return (
          el &&
          (el.tagName.toLowerCase() === "svg"
            ? el.getBBox().width > 60
            : el.complete && el.naturalWidth > 0)
        );
      })
      .catch(() => assert.fail("missing scene " + before.id));
  }
  await option.click();
  assert(await page.isEnabled("#submit"));
  await page.click("#submit");
  await page.waitForSelector(".feedback");
  assert.equal(await page.locator(".verdict.error").count(), correct ? 0 : 1);
  if (before.kind === "field") {
    const body = await page.innerText(".feedback");
    assert(body.includes(w.field.why), w.id + " missing reasoning");
    assert(body.includes(w.field.next), w.id + " missing next step");
    assert.equal(
      await page.locator(".handoff p").textContent(),
      w.field.english,
    );
    if (w.field.pitfalls && !correct)
      assert(body.includes(w.field.pitfalls[before.ids[j]]));
  }
  if (before.kind === "field" || before.kind === "reverse")
    await page.click(".theory summary");
  const info = await page.innerText(".feedback");
  if (w.usage) {
    assert(info.includes(w.usage.label), w.id + " missing usual label");
    assert(info.includes(w.usage.purpose), w.id + " missing purpose");
    if (before.kind === "field")
      assert(!(await page.locator(".handoff").isVisible()));
  }
  for (const k of [
    ...(w.usage ? [] : ["term_en", "term_zh"]),
    "analogy",
    "example",
    "intuition",
    "criterion",
  ])
    assert(info.includes(w[k]), w.id + " missing " + k);
  if (before.kind === "reverse") {
    assert(info.includes(w.reverse.choices[right].why));
    assert(info.includes(w.reverse.choices[before.ids[j]].why));
    await page.locator(".notes summary").first().click();
    const notes = await page.innerText(".feedback");
    assert(w.reverse.choices.every((c) => notes.includes(c.why)));
  }
  await fits(page);
  return before;
}
async function daily(b) {
  const page = await open(b, 390, 844);
  assert.equal(await page.innerText(".motto"), "把工程原理，练成条件反射。");
  assert.equal(await page.innerText(".logo small"), "机器人概念直觉训练");
  assert.equal(await page.locator(".trace .pin").count(), 2);
  assert.equal((await state(page)).daily.pending.kind, "field");
  await page.click(".hint summary");
  assert((await page.innerText(".clue")).includes(card("hysteresis").analogy));
  await page.click(".hint summary");
  await fits(page);
  const kinds = [];
  for (let i = 0; i < 10; i++) {
    const q = await graded(page, "daily", i !== 0);
    kinds.push(q.kind);
    if (!i) {
      await page.click("[data-copy]");
      assert.equal(
        await page.evaluate(() => window.testText),
        card("hysteresis").field.english,
      );
      const prior = await state(page);
      await page.reload();
      await page.waitForSelector(".feedback");
      assert.deepEqual(await state(page), prior);
    }
    if (i === 3) await page.click("#theme");
    await page.click("#submit");
  }
  assert.equal(new Set(kinds).size, 7);
  assert.equal((await state(page)).days.length, 1);
  assert((await page.innerText(".finish")).includes("9 / 10"));
  const end = await state(page);
  const notes = end.daily.ids
    .filter((id, i) => end.daily.kinds[i] === "field")
    .map(card);
  assert.equal(notes.length, 4);
  await page.click(".recap summary");
  for (const w of notes)
    assert((await page.innerText(".recap")).includes(w.field.next));
  await page.click(".recap [data-copy]");
  assert.equal(
    await page.evaluate(() => window.testText),
    notes.map((w) => w.term_en + " · " + w.field.english).join("\n\n"),
  );
  await page.reload();
  await page.waitForSelector(".recap");
  assert.equal((await state(page)).daily.kinds.length, 10);
  const previous = (await state(page)).p.hysteresis;
  await page.click("#retry");
  assert((await page.innerText(".tags")).includes("现场判断"));
  await page.click(".hint summary");
  assert((await page.innerText(".hint")).includes(card("hysteresis").analogy));
  const right =
    card("hysteresis").field.choices[card("hysteresis").field.answer];
  await page.getByText(right, { exact: true }).click();
  await page.click("#submit");
  await page.click("#submit");
  const after = (await state(page)).p.hysteresis;
  assert(!after.wrong);
  assert.equal(previous.due, after.due);
  await jump(page, "domains");
  assert.equal(await page.locator(".domain-item").count(), 20);
  await page.click('.robot-area[data-area="感知与定位"] > summary');
  await fits(page);
  await page.click("[data-nav='domains/perception']");
  await page.waitForSelector(".roadmap");
  const perception = require("./domains.json")
    .flatMap((a) => a.domains)
    .find((m) => m.id === "perception");
  assert.equal(
    await page.locator(".entry").count(),
    new Set([
      ...perception.ids,
      ...perception.items.flatMap((i) => i.words || []),
    ]).size,
  );
  assert.equal(await page.locator("[data-id=wheel-odometry]").count(), 1);
  await page.click(".book-back");
  await page.waitForSelector('.robot-area[data-area="感知与定位"][open]');
  await page.click('.robot-area[data-area="本体与运动"] > summary');
  await page.click("[data-nav='domains/body']");
  await page.waitForSelector(".roadmap");
  assert((await page.innerText(".roadmap")).includes("减速器"));
  await jump(page, "map");
  await page.click("[data-view=hysteresis]");
  await page.click(".map-detail .principle summary");
  assert.equal(await page.locator(".map-detail .scene").count(), 2);
  assert.equal(
    (await page.locator(".life .art").evaluate((el) => el.getBBox().width)) >
      100,
    true,
  );
  await page.click("[data-experiment]");
  await page.click("[data-path=high]");
  assert.deepEqual(await page.locator("output").allTextContents(), [
    "20°C · 暖气关",
    "0.05 rad/s · 拖动",
  ]);
  await page.click("[data-path=low]");
  assert.deepEqual(await page.locator("output").allTextContents(), [
    "20°C · 暖气开",
    "0.05 rad/s · 保持",
  ]);
  await page.locator(".warm input").press("End");
  await page.locator(".warm input").press("ArrowLeft");
  assert.equal(await page.locator(".warm output").innerText(), "23°C · 暖气关");
  await page.locator(".warm input").press("Home");
  assert.equal(await page.locator(".warm output").innerText(), "16°C · 暖气开");
  await page.click("[data-experiment]");
  await page.locator(".map-detail .notes").last().locator("summary").click();
  assert(
    (await page.innerText(".map-detail .detail")).includes(
      card("hysteresis").boundary,
    ),
  );
  await page.click("[data-close]");
  assert.equal(await page.locator(".branch").count(), 21);
  await page.click("[data-filter='3']");
  assert.equal(await page.locator(".track").count(), 1);
  await page.click("[data-nav='branch/hand-eye-calibration']");
  await page.waitForSelector(".challenge");
  for (let i = 0; i < 2; i++) {
    await graded(page, "branch", true);
    await page.click("#submit");
  }
  assert((await page.innerText(".finish")).includes("2 / 2"));
  assert.equal((await state(page)).daily.results.length, 10);
  await jump(page, "library");
  for (const [query, id] of [
    ["command_interface", "command-interface"],
    ["state interface", "state-interface"],
    ["状态接口", "state-interface"],
    ["ci/cd", "build-artifact"],
    ["持续集成", "job-dependency"],
  ]) {
    await page.fill(".search input", query);
    const display = await page
      .locator('[data-id="' + id + '"] summary')
      .innerText();
    assert(
      display.includes(card(id).usage.label) &&
        display.includes(card(id).usage.purpose),
    );
    assert(
      !display.includes("state interface") &&
        !display.includes("command interface"),
    );
  }
  await page.fill("input", "公交");
  await page.click(".entry summary");
  await page.waitForSelector(".entry .detail");
  await page.click(".entry .principle summary");
  assert(
    (await page.innerText(".entry .detail")).includes(card("jitter").example),
  );
  await page.click(".entry .primary");
  await page.waitForSelector(".challenge");
  await graded(page, "case", true);
  await page.evaluate(
    () =>
      (navigator.clipboard.writeText = async () => {
        throw new Error("Denied");
      }),
  );
  await page.click(".feedback [data-copy]");
  assert((await page.innerText(".feedback")).includes("手动复制"));
  assert.equal(
    await page.evaluate(() => getSelection().toString()),
    card("jitter").field.english,
  );
  await page.click("#submit");
  await page.click(".finish [data-nav=library]");
  await page.waitForSelector('.entry[data-id="jitter"][open] .principle[open]');
  assert.equal(await page.inputValue(".search input"), "公交");
  await page.click(".entry[open] .secondary");
  await page.waitForSelector(".challenge");
  assert(
    (await page.innerText(".prompt")).includes(card("jitter").reverse.question),
  );
  await graded(page, "single", true);
  await page.click("#submit");
  await page.click(".finish [data-nav=library]");
  await page.waitForSelector('.entry[data-id="jitter"][open] .principle[open]');
  assert.equal(await page.inputValue(".search input"), "公交");
  await page.click(".entry[open] .read-jump");
  await page.waitForSelector('[data-reading="jitter"]');
  await page.click('.read-practice [data-nav="reverse/jitter"]');
  await page.waitForSelector(".challenge");
  await page.click(".round-head .back");
  await page.waitForSelector('[data-reading="jitter"]');
  assert.equal(await page.locator('.single-head [data-nav="library"]').count(), 1);
  await page.click(".single-head .book-back");
  await page.waitForSelector('.entry[data-id="jitter"][open] .principle[open]');
  assert.equal(await page.inputValue(".search input"), "公交");
  await page.click("#add");
  await page.click("#usage-template");
  const usage = JSON.parse(await page.inputValue("textarea"))[0];
  assert.deepEqual(usage.usage, { label: "", purpose: "" });
  assert(!("term_en" in usage) && !("english" in usage.field));
  await page.click("#template");
  const template = JSON.parse(await page.inputValue("textarea"))[0];
  assert.equal(template.reverse.choices.length, 4);
  assert.equal(template.field.choices.length, 4);
  const uploaded = {
    ...card("jitter"),
    id: "example-new",
    term_en: "new example",
    term_zh: "导入测试",
  };
  await page.fill(
    "textarea",
    JSON.stringify({
      ...uploaded,
      reverse: { ...uploaded.reverse, answer: 7 },
    }),
  );
  await page.click("#preview");
  assert((await page.innerText("#result")).includes("answer"));
  await page.fill("textarea", JSON.stringify([uploaded]));
  await page.click("#preview");
  assert((await page.innerText("#result")).includes(uploaded.reverse.question));
  await page.click("#confirm");
  await page.waitForSelector("[data-id=example-new][open]");
  await page.reload();
  await page.waitForSelector("[data-id=example-new][open] .primary");
  await page.click("[data-id=example-new][open] .secondary");
  await page.waitForSelector(".challenge");
  assert((await page.innerText(".prompt")).includes(uploaded.reverse.question));
  await jump(page, "library");
  await page.click("#add");
  const plain = structuredClone(card("state-interface"));
  plain.id = "local-reading";
  plain.usage.label = "现场读数";
  delete plain.field.english;
  delete plain.term_en;
  await page.fill("textarea", JSON.stringify(plain));
  await page.click("#preview");
  await page.click("#confirm");
  await page.click("[data-id=local-reading] .primary");
  await page.waitForSelector(".challenge");
  assert((await state(page)).case.pending.kind === "field");
  await page.click(".opt");
  await page.click("#submit");
  await page.waitForSelector(".feedback");
  assert((await page.innerText(".feedback")).includes("现场读数"));
  assert(!/undefined|英文交接描述/.test(await page.innerText(".feedback")));
  await page.context().close();
  console.log("离线日练、错题重刷、知识地图、概念搜索、单题练习和新版导入通过");
}
async function sweep(b, mode) {
  const page = await open(b, 320, 650, "#" + mode);
  const set = new Set();
  let missed = 0;
  const rounds = Math.ceil(cards.length / 10);
  for (let round = 0; round < rounds; round++) {
    if (round === 1) await page.setViewportSize({ width: 390, height: 844 });
    if (round === 2) await page.setViewportSize({ width: 1300, height: 780 });
    if (round === 3) await page.setViewportSize({ width: 375, height: 720 });
    if (round === 4) await page.setViewportSize({ width: 980, height: 800 });
    for (let i = 0; i < 10; i++) {
      const q = await graded(page, mode, i % 3 !== 0);
      if (i % 3 === 0) missed++;
      assert.equal(q.kind, mode);
      if (set.size < cards.length) assert(!set.has(q.id));
      set.add(q.id);
      if (!i) {
        const answered = await state(page);
        await page.reload();
        await page.waitForSelector(".feedback");
        assert.deepEqual(await state(page), answered);
      }
      await page.click("#submit");
    }
    if (round < rounds - 1) await page.click("#another");
  }
  const data = await state(page);
  assert.equal(set.size, cards.length);
  assert.equal(data.days.length, 0);
  assert.equal(
    Object.values(mode === "field" ? data.applied : data.transfers).reduce(
      (n, item) => n + item.attempts - item.hits,
      0,
    ),
    missed,
  );
  assert.equal(data.daily.results.length, 0);
  await jump(page, "wrong");
  await page.waitForSelector("#streak[aria-current]");
  assert.equal(
    await page.locator(".entry").count(),
    Object.values(data.p).filter((r) => r.wrong).length,
  );
  const tomorrow = await page.evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString();
  });
  await page.clock.setFixedTime(new Date(tomorrow));
  await page.click("nav [data-nav=today]");
  await page.waitForSelector(".challenge");
  const next = (await state(page)).daily;
  assert(next.ids.every((id) => data.p[id]?.wrong));
  assert.equal(next.ids.length, 10);
  await fits(page);
  assert.notEqual(next.day, data.daily.day);
  await page.context().close();
  console.log(
    mode === "field"
      ? `现场混练 ${rounds} 轮、全部 ${cards.length} 个现场问题及可复制英文逐条核对通过`
      : `320px、390px、桌面端离线 ${rounds} 轮 ${rounds * 10} 题、答案判定与 ${cards.length * 4} 个解释通过`,
  );
}
async function upgrade(b) {
  const page = await open(b, 1200, 830);
  const data = await state(page);
  const [id, ...rest] = data.daily.ids;
  const legacy = {
    id: "old",
    term_zh: "旧卡",
    term_en: "old card",
    example: "一个例子",
    criterion: "当某情况发生时，考虑其他动作避免失效。",
    confusable: "辨析",
    line: "工程工具",
    source: "复述",
    added_at: "2026-12-26",
  };
  data.extra = [legacy];
  data.daily.ids = [id, legacy.id, ...rest.slice(1)];
  data.daily.pending = {
    id,
    ids: [id, "hold", "drag", "deadband"],
    pick: "hold",
  };
  data.p[id] = {
    wrong: true,
    level: -1,
    due: "2099-01-01",
    last: data.daily.day,
  };
  data.days = ["2025-01-02"];
  await page.evaluate(
    (s) => (localStorage.robotStudy = JSON.stringify(s)),
    data,
  );
  await page.reload();
  await page.waitForSelector(".feedback");
  assert.deepEqual((await state(page)).p, data.p);
  assert.deepEqual((await state(page)).days, data.days);
  await page.click("#submit");
  const resumed = await state(page);
  resumed.daily.pending = { id: "old", kind: "criterion", ids: ["old"] };
  await page.evaluate(
    (s) => (localStorage.robotStudy = JSON.stringify(s)),
    resumed,
  );
  await page.reload();
  await page.fill("#typed", "old card");
  await page.keyboard.press("Enter");
  await page.waitForSelector(".feedback");
  assert(!(await state(page)).p.old.wrong);
  await page.keyboard.press("Enter");
  await page.waitForSelector(".challenge");
  assert.equal((await state(page)).daily.results.length, 2);
  await page.context().close();
  console.log("旧版进行中的答题、导入卡与键盘操作通过");
}

async function scenarioBooks(b) {
  const all = require("./books.json");
  const page = await open(b, 390, 844, "#books");
  const initial = await state(page);
  await page.waitForSelector(".bookshelf");
  assert.equal(await page.locator(".volume").count(), all.length);
  for (const width of [320, 390, 600, 844, 1280]) {
    await page.setViewportSize({ width, height: 760 });
    const gaps = await page
      .locator(".shelf-group + .shelf-group h3")
      .evaluateAll((els) =>
        els.map((el) => {
          const prev = el.parentElement.previousElementSibling;
          const top = el.getBoundingClientRect().top;
          const next = el.nextElementSibling
            .querySelector(".book-topic")
            .getBoundingClientRect().top;
          return [
            top - prev.getBoundingClientRect().bottom,
            next - el.getBoundingClientRect().bottom,
          ];
        }),
      );
    assert(
      gaps.length === 2 &&
        gaps.every(
          ([before, after]) => before >= 28 && after >= 12 && after < before,
        ),
      JSON.stringify({ width, gaps }),
    );
    await fits(page);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll(".book-cover")).every(
      (el) => el.getBBox().height >= 90,
    ),
  );
  await fits(page);
  assert.equal(await page.locator("nav [data-nav=reverse]").count(), 0);
  await jump(page, "library");
  await page.fill(".search input", "碰撞几何体");
  assert.equal(await page.locator(".entry").count(), 1);
  await page.fill(".search input", "");

  await page.waitForSelector(".entry");
  assert.equal(await page.locator(".entry").count(), cards.length);
  await jump(page, "books");
  const done = new Set();
  for (const [i, book] of all.entries()) {
    const openBook = `[data-nav="book/${book.id}"]`;
    await page.click(".bookshelf " + openBook);
    await page.waitForSelector("#book-start");
    const remaining = book.ids.filter((id) => !done.has(id));
    assert.equal(await page.innerText(".book-detail h1"), book.title);
    assert.equal(await page.locator(".lesson").count(), book.ids.length);
    assert(
      (await page.innerText("#book-start")).includes(String(remaining.length)),
    );
    await fits(page);
    if (i === 0) {
      await page.click(".lesson summary");
      await page.click(".lesson[open] .primary");
      await page.waitForSelector(".challenge");
      await page.click(".back");
      await page.waitForSelector("#book-start");
    }
    await page.click("#book-start");
    await page.waitForSelector(".challenge");
    assert.deepEqual((await state(page)).bookRounds[book.id].ids, remaining);
    for (const [j, id] of remaining.entries()) {
      const failOnce = i === 0 && j === 0;
      const q = await graded(page, book.id, !failOnce);
      assert.equal(q.id, id);
      assert.equal(q.kind, "field");
      if (failOnce) {
        const prev = await state(page);
        assert(prev.p[id].wrong);
        await page.reload();
        await page.waitForSelector(".feedback");
        assert.deepEqual((await state(page)).applied, prev.applied);
        await page.click(".back");
        await page.click("#book-start");
        await page.waitForSelector(".feedback");
        assert.deepEqual((await state(page)).applied, prev.applied);
      } else done.add(id);
      await page.click("#submit");
    }
    await page.waitForSelector(".finish");
    if (i === 0) {
      const first = book.ids[0];
      const due = (await state(page)).p[first].due;
      await page.click(openBook);
      await page.click("#book-start");
      await page.waitForSelector(".challenge");
      assert.deepEqual((await state(page)).bookRounds[book.id].ids, [first]);
      await graded(page, book.id, true);
      await page.click("#submit");
      await page.waitForSelector(".finish");
      assert.equal((await state(page)).p[first].due, due);
      assert(!(await state(page)).p[first].wrong);
      done.add(first);
    }
    assert(
      (await page.innerText(".finish")).includes(
        `${book.ids.length} / ${book.ids.length}`,
      ),
    );
    await page.reload();
    await page.waitForSelector(".finish .guide");
    await page.click(".guide [data-copy]");
    assert.equal(await page.evaluate(() => window.testText), book.takeaway);
    await page.click(openBook);
    await page.waitForSelector("#book-start");
    assert.equal(
      await page.innerText("#book-start"),
      `再练 ${book.ids.length} 题`,
    );
    await page.click(".book-back");
    await page.waitForSelector(".bookshelf");
    assert((await page.innerText(openBook)).includes("已完成"));
    if (i === 0) await page.setViewportSize({ width: 320, height: 650 });
    if (i === 2) await page.setViewportSize({ width: 1300, height: 790 });
    await fits(page);
  }
  assert.equal(done.size, cards.length);
  const final = await state(page);
  assert.deepEqual(final.daily, initial.daily);
  assert.deepEqual(final.days, initial.days);
  assert.equal(final.applied["continuous-collision"].attempts, 1);
  assert.equal(final.applied.damping.attempts, 1);
  await page.click('[data-nav="book/control"]');
  await page.waitForSelector(".book-detail");
  await page.click("#book-start");
  await page.waitForSelector(".challenge");
  assert.equal(
    (await state(page)).bookRounds.control.ids.length,
    all.find((b) => b.id === "control").ids.length,
  );
  assert((await state(page)).bookRounds.control.replay);
  await page.context().close();
  console.log("离线词本、单题返回、续练、重练、补错、跨词本去重与排查思路通过");
}
async function pausing(b) {
  const page = await open(b, 390, 844, "#reverse");
  await page.waitForSelector(".challenge");
  const q = await graded(page, "reverse", true);
  assert.equal(q.id, "hysteresis");
  await page.click(".feedback [data-pause]");
  const paused = await state(page);
  assert(paused.paused.hysteresis);
  assert(!paused.daily.ids.includes(q.id));
  assert.equal(paused.daily.ids.length, 10);
  await page.reload();
  await page.waitForSelector(".feedback");
  assert.equal(
    await page.getAttribute(".feedback [data-pause]", "aria-pressed"),
    "true",
  );
  assert.deepEqual((await state(page)).transfers, paused.transfers);
  await page.click("#submit");
  await page.waitForSelector(".challenge");
  assert.notEqual((await state(page)).reverse.pending.id, q.id);
  await jump(page, "map");
  await page.click("[data-nav=field]");
  await page.waitForSelector(".challenge");
  assert(!(await state(page)).field.ids.includes(q.id));
  await jump(page, "books");
  await page.click('[data-nav="book/control"]');
  await page.waitForSelector(".book-detail");
  assert.equal(await page.locator("[data-id=hysteresis]").count(), 1);
  await jump(page, "paused");
  await page.click(".entry summary");
  await page.setViewportSize({ width: 320, height: 650 });
  await fits(page);
  await page.click(".entry [data-pause]");
  await page.waitForSelector(".no-result");
  assert(!(await state(page)).paused.hysteresis);
  assert.deepEqual((await state(page)).transfers, paused.transfers);
  await page.click("nav [data-nav=today]");
  await page.waitForSelector(".challenge,.study");
  const old = await graded(page, "daily", false);
  const previous = (await state(page)).p[old.id];
  await page.click(".feedback [data-pause]");
  await page.click("#submit");
  const tomorrow = await page.evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString();
  });
  await page.clock.setFixedTime(new Date(tomorrow));
  await page.click("nav [data-nav=today]");
  await page.waitForSelector(".challenge,.study");
  const data = await state(page);
  assert(!data.daily.ids.includes(old.id));
  assert.deepEqual(data.p[old.id], previous);
  await page.context().close();
  console.log("掌握后移出、暂停跨日、从概念库恢复、已答题和历史进度保留通过");
}

async function reachLab(b) {
  const page = await b.newPage({
    viewport: { width: 390, height: 844 },
    locale: "zh-CN",
    timezoneId: "Asia/Shanghai",
  });
  page.setDefaultTimeout(5000);
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto(base + "lab.html");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.waitForFunction(() => navigator.serviceWorker.controller != null);
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForFunction(
    () => !!document.querySelector("#shoulder")?.getAttribute("transform"),
  );
  assert.equal(await page.evaluate(() => localStorage.robotStudy), undefined);
  assert(await page.isDisabled("#confirm"));
  const hasSpace = async () => {
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
      0,
    );
    assert(
      await page.evaluate(() => {
        const a = document.querySelector("#scene");
        return a.getBoundingClientRect().width > 250;
      }),
    );
  };
  await hasSpace();
  await page.click("[data-value=yes]");
  await page.click("#confirm");
  await page.waitForSelector("#slider");
  assert.equal(await page.innerText("#report"), "太近，差 5 cm");
  const reached = async (want) => {
    await page.waitForFunction((x) => {
      const tip = document
        .querySelector("#hand")
        .transform.baseVal.getItem(0).matrix;
      return (
        Math.abs(tip.e - (40 + 5 * x)) < 0.01 && Math.abs(tip.f - 184) < 0.01
      );
    }, want);
  };
  await reached(10);
  await page.focus("#offset");
  for (let j = 0; j < 5; j++) await page.keyboard.press("ArrowRight");
  assert.equal(await page.innerText("#report"), "刚好够到最近点");
  await page.keyboard.press("End");
  assert.equal(await page.innerText("#report"), "太远，差 5 cm");
  assert(await page.isDisabled("#up"));
  await reached(50);
  await page.keyboard.press("Home");
  assert.equal(await page.innerText("#report"), "太近，差 10 cm");
  assert(await page.isDisabled("#down"));
  await page.click("#up");
  assert.equal(await page.inputValue("#offset"), "1");
  const box = await page.locator("#scene").boundingBox();
  const dragTo = async (from, to) => {
    const px = (cm) => box.x + ((40 + 5 * cm) / 360) * box.width;
    const y = box.y + (184 / 256) * box.height;
    await page.mouse.move(px(from), y);
    await page.mouse.down();
    await page.mouse.move(px(to), y, { steps: 8 });
    await page.mouse.up();
  };
  await dragTo(1, 36);
  await reached(36);
  assert.equal(await page.inputValue("#offset"), "36");
  assert.equal(await page.innerText("#report"), "够得到");
  await page.click("#learn summary");
  assert((await page.innerText("#why")).includes("10 到 50 cm"));
  await page.click("#transfer");
  assert(await page.isDisabled("#confirm"));
  assert.equal(await page.innerText("#size-a"), "26 cm");
  assert.equal(await page.innerText("#size-b"), "22 cm");
  assert.equal(await page.inputValue("#offset"), "5");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.click("[data-value=yes]");
  await page.click("#confirm");
  await reached(5);
  assert.equal(await page.innerText("#phase"), "预测正确");
  assert.equal(await page.innerText("#report"), "够得到");
  await dragTo(5, 48);
  await reached(48);
  assert.equal(await page.innerText("#report"), "刚好完全伸直");
  await page.click("#up");
  assert.equal(await page.innerText("#report"), "太远，差 1 cm");
  await page.click("#learn summary");
  for (const width of [
    320, 360, 375, 390, 430, 768, 820, 860, 861, 1024, 1280, 1440,
  ]) {
    await page.setViewportSize({ width, height: 740 });
    await hasSpace();
  }
  await page.click("#transfer");
  assert(await page.isHidden("#answer"));
  assert.equal(await page.innerText("#count"), "1 / 2");
  assert.equal(await page.evaluate(() => localStorage.robotStudy), undefined);
  await page.click(".shelf");
  await page.waitForSelector(".bookshelf");
  assert.equal((await state(page)).daily.results.length, 0);
  assert.deepEqual((await state(page)).p, {});
  await page.context().close();
  console.log(
    "断网独立实验，两组杆长、真实拖动、键盘微调、减弱动效、12 种宽度与日练隔离通过",
  );
}

async function catalogAndRecords(b) {
  const page = await open(b, 390, 844, "#explore");
  const baseData = await state(page);
  const selectors = ["explore", "today"];
  assert.equal(await page.locator("nav button").count(), 2);
  assert.equal(await page.locator(".scene-preview .volume").count(), 3);
  for (const key of selectors)
    assert.equal(await page.locator(`nav [data-nav=${key}]`).count(), 1);
  assert.equal(await page.locator(".plan-jump").count(), 2);
  await page.fill(".search input", "图解");
  assert.equal(await page.locator(".search-results .read-jump").count(), 8);
  for (const [q, expected] of [
    ["MCP", "ai/012"],
    ["031", "ai/031"],
    ["Goal", "ai/031"],
    ["R007", "domains/R007"],
    ["AI:031", "ai/031"],
  ]) {
    await page.fill(".search input", q);
    assert.equal(
      await page.locator(`.map-topic[data-nav="${expected}"]`).count(),
      1,
      q,
    );
  }
  await page.fill(".search input", "");
  await page.click(".plan-jump[data-nav=ai]");
  await page.waitForSelector(".map-home");
  assert.equal(await page.locator(".domain-item").count(), 10);
  await page.click("[data-tier=P0]");
  assert.equal(await page.locator(".domain-item").count(), 6);
  await page.click("[data-tier=P1]");
  assert.equal(await page.locator(".domain-item").count(), 4);
  await page.click("[data-tier=全部]");
  await page.click(".paths summary");
  assert.equal(await page.locator(".paths section").count(), 4);
  await page.click(".paths summary");
  const aiInput = require("./ai-map.json");
  const pilot = require("./ai-031.json");
  const { readings } = await import("./readings.mjs");
  const guide = new Map(readings.map((r) => [r.id, r]));
  const robotDomains = require("./domains.json").flatMap((g) => g.domains);
  const details = async () =>
    page.evaluate(() =>
      JSON.parse(localStorage["reflex.knowledge.v1"] || "{}"),
    );
  for (const [plan, mods] of [
    ["ai", aiInput.modules],
    ["domains", robotDomains],
  ]) {
    if (plan === "domains") await jump(page, "domains");
    for (const mod of mods) {
      const id = mod.id;
      if (plan === "domains") {
        const area = page.locator(`.robot-area:has([data-nav="domains/${id}"])`);
        if (!(await area.evaluate((el) => el.open))) await area.locator("summary").click();
      }
      await page.click(`.domain-item[data-nav="${plan}/${id}"]`);
      await page.waitForSelector(".topic-list");
      assert.equal(
        await page.locator(".topic-list .map-topic").count(),
        mod.items.length,
      );
      assert.deepEqual(
        await page.locator(".topic-list .topic-question").allTextContents(),
        mod.items.map((i) => guide.get(i.id)?.question || i.front),
      );
      assert.deepEqual(
        await page
          .locator(".topic-list .map-topic")
          .evaluateAll((els) => els.map((el) => el.dataset.code)),
        mod.items.map((i) => i.id),
      );
      await fits(page);
      await page.click(".map-up .book-back");
      await page.waitForSelector(".map-home");
    }
  }
  assert.deepEqual(await details(), {});
  await page.fill(".map-home input", "R018");
  await page.click('[data-nav="domains/R018"]');
  await page.waitForSelector('[data-topic="robot:R018"]');
  assert(!(await page.locator(".topic-back").isVisible()));
  await page.waitForSelector('[data-reading="R018"] .insight-box');
  assert.equal(await page.isVisible("#show-back"), false);
  await page.click(".topic-practice summary");
  await page.click("#show-back");
  await page.waitForSelector(".back-lines");
  assert.equal(await page.locator(".topic-back .entry").count(), 3);
  await page.check("#self-check");
  await page.selectOption("#self-level", "2");
  await page.reload();
  await page.waitForSelector(".back-lines");
  assert(await page.isChecked("#self-check"));
  assert.equal(await page.inputValue("#self-level"), "2");
  await jump(page, "ai");
  await page.click("[data-nav='ai/04']");
  await page.waitForSelector(".module-priority");
  await page.selectOption(".module-priority", "P1");
  await page.reload();
  await page.waitForSelector(".module-priority");
  assert.equal(await page.inputValue(".module-priority"), "P1");
  await page.click(".map-up .book-back");
  await page.waitForSelector(".map-home");
  await page.click("[data-tier=P1]");
  assert.equal(await page.locator(".domain-item").count(), 5);
  await page.click("[data-tier=全部]");
  assert.equal(await page.locator(".domain-item").count(), 10);
  await page.click(".featured-topic");
  if (!(await page.isVisible("#reply")))
    await page.click(".topic-practice summary");
  await page.waitForSelector("#reply");
  assert.equal(await page.innerText(".topic-scene"), pilot.scenario);
  assert(!(await page.locator(".topic-back").isVisible()));
  assert.equal(await page.locator(".pending").count(), 0);
  assert(await page.isDisabled("#show-back"));
  await page.fill("#reply", "   ");
  assert(await page.isDisabled("#show-back"));
  const answer = "在测试范围内记录观察到的现象。<仅此设备>";
  await page.fill("#reply", answer);
  await page.click("#show-back");
  await page.waitForSelector("#self-level");
  assert.equal(await page.locator(".pending").count(), 0);
  assert.equal(await page.inputValue("#self-level"), "");
  assert.equal(await page.locator(".topic-link").count(), 3);
  await page.selectOption("#self-level", "0");
  await page.reload();
  await page.waitForSelector("#self-level");
  assert.equal(await page.inputValue("#self-level"), "0");
  assert.equal(await page.inputValue("#reply"), answer);
  assert.equal((await details()).answers["ai:031"], answer);
  for (const width of [320, 345, 390, 430, 768, 980, 1024, 1440]) {
    await page.setViewportSize({ width, height: 755 });
    await fits(page);
  }
  await page.click('[data-nav="ai/034"]');
  await page.waitForSelector('[data-topic="ai:034"]');
  assert.equal(await page.locator("#reply").count(), 0);
  await page.waitForSelector('[data-reading="034"] .insight-box');
  assert(!(await page.isVisible("#show-back")));
  await page.click(".topic-practice summary");
  await page.waitForSelector("#self-level");
  assert.equal(await page.locator(".pending").count(), 0);
  assert.equal(await page.inputValue("#self-level"), "");
  await jump(page, "records");
  assert((await page.innerText(".record-maps")).includes("1 / 104"));
  assert((await page.innerText(".record-maps")).includes("1 / 195"));
  assert.deepEqual(await state(page), baseData);
  assert.deepEqual(await page.locator(".stages b").allTextContents(), [
    "0",
    "0",
    "0",
    "0",
  ]);
  for (const n of [0, 1, 2]) {
    await jump(page, "library");
    await page.click("#add");
    await page.click("#concept-template");
    await page.waitForFunction(() =>
      document.querySelector("textarea")?.value.includes("ai:031"),
    );
    assert.deepEqual(JSON.parse(await page.inputValue("textarea")), pilot);
    assert(!(await page.inputValue("textarea")).includes(answer));
    if (n)
      await page.fill(
        "textarea",
        JSON.stringify({
          ...pilot,
          back: { criterion: "<b>本地补充示例</b>" },
        }),
      );
    await page.click("#preview");
    assert(
      (await page.innerText("#result")).includes(
        n === 1 ? "将更新 1 张" : "无需重复添加",
      ),
    );
    await page.click("#confirm");
    await page.waitForSelector('[data-topic="ai:031"]');
    if (n) {
      assert.equal(
        await page.innerText(".back-lines p"),
        "<b>本地补充示例</b>",
      );
      assert.equal(await page.locator(".back-lines p b").count(), 0);
    }
    assert.equal(await page.inputValue("#reply"), answer);
    assert.equal(await page.inputValue("#self-level"), "0");
    assert.deepEqual(await state(page), baseData);
  }
  await jump(page, "ai");
  assert.equal(await page.locator(".domain-item").count(), 10);
  const downloads = await page.evaluate(async () =>
    Promise.all(
      [...document.querySelectorAll(".map-foot a[download]")].map(
        async (link) => (await fetch(link.href)).text(),
      ),
    ),
  );
  assert.equal(downloads.length, 2);
  assert(
    downloads.every((t) => !t.includes(answer) && !t.includes("本地补充示例")),
  );
  await page.context().close();
  console.log(
    "离线双清单、299 项原题、优先级、共学卡、未评估与 L0、重复导入及个人回答隔离通过",
  );
}

async function mastery(b) {
  const page = await open(b, 320, 690, "#explore"),
    initial = await state(page);
  await fits(page);
  const counts = () => page.locator(".stages b").allTextContents();
  for (const [i, id] of ["gmo", "leso", "fcl", "toppra"].entries()) {
    await jump(page, "explore");
    assert.equal(await page.locator(".quick-start").count(), 0);
    await page.fill(".search input", id.toUpperCase());
    await page.click(`.search-results [data-id="${id}"] >summary`);
    await page.waitForSelector(".purpose-guide");
    await fits(page);
    const w = card(id);
    const text = await page.innerText(".purpose-guide");
    for (const k of ["what", "why", "how"]) assert(text.includes(w.guide[k]));
    assert.equal(await page.locator(".deeper[open]").count(), 0);
    await page.click(".entry .principle summary");
    await page.waitForFunction(
      () => document.querySelector(".life .art")?.getBBox().width > 60,
    );
    await page.click(".deeper summary");
    assert((await page.innerText(".deeper")).includes(w.guide.deeper));
    assert.equal(
      await page.getAttribute(".deeper .reference", "href"),
      w.guide.url,
    );
    await page.click("#streak");
    await page.waitForSelector(".mastery");
    assert.deepEqual(await counts(), [String(i + 1), "0", "0", "0"]);
  }
  await page.click('[data-nav="records/seen"]');
  await page.waitForSelector(".entry");
  assert.equal(await page.locator(".entry").count(), 4);
  await page.click("[data-id=toppra] > summary");
  await page.click("[data-id=toppra] .primary");
  await page.waitForSelector(".challenge");
  await graded(page, "case", true);
  await page.click("#submit");
  await page.click(".finish [data-nav=records]");
  await page.waitForSelector(".mastery");
  assert.deepEqual(await counts(), ["4", "1", "0", "0"]);
  assert.equal(
    await page.getAttribute(".next-study", "data-nav"),
    "reverse/toppra/records",
  );
  await page.click(".next-study");
  await page.waitForSelector(".challenge");
  await graded(page, "single", true);
  await page.click("#submit");
  await jump(page, "records");
  assert.deepEqual(await counts(), ["4", "1", "1", "0"]);
  assert.deepEqual((await state(page)).daily, initial.daily);
  const tomorrow = await page.evaluate(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString();
  });
  await page.clock.setFixedTime(new Date(tomorrow));
  await page.click('[data-nav="records/both"]');
  await page.waitForSelector(".entry");
  await page.click("[data-id=toppra] > summary");
  await page.click("[data-id=toppra] .primary");
  await page.waitForSelector(".challenge");
  await graded(page, "case", true);
  await jump(page, "records");
  assert.deepEqual(await counts(), ["4", "1", "1", "1"]);
  await page.context().close();
  console.log("四张用法卡及原始资料、现场正确、反向迁移与隔日验证记录通过");
}

async function atlasStudy(browser) {
  const page = await open(browser, 390, 844, "#map");
  const active = async () =>
    await page.getAttribute("[data-filter][aria-pressed=true]", "aria-label");
  const status = async (id) =>
    await page.getAttribute(`[data-view="${id}"]`, "data-status");
  const checkMembership = async () => {
    assert.equal(await page.getAttribute("#streak", "aria-current"), "page");
    assert.equal(await page.locator("nav [aria-current]").count(), 0);
  };
  const checkBranches = async () => {
    assert(
      await page.evaluate(() => {
        const panel = document.querySelector(".map-detail");
        const opened = document
          .querySelector("[data-view][aria-expanded=true]")
          .closest(".branch");
        const branches = Array.from(
          opened.parentElement.querySelectorAll(".branch"),
        );
        const index = branches.indexOf(opened);
        const last =
          (innerWidth > 720 && index % 2 === 0 && branches[index + 1]) ||
          opened;
        return (
          panel.previousElementSibling === last &&
          [...document.querySelectorAll(".branches")].every((row) => {
            const group = [...row.querySelectorAll(".branch")].map((el) =>
              el.getBoundingClientRect(),
            );
            return group.every(
              (cell, i) =>
                innerWidth <= 720 ||
                !(i % 2) ||
                (cell.top === group[i - 1].top &&
                  cell.bottom === group[i - 1].bottom),
            );
          })
        );
      }),
    );
  };
  await checkMembership();
  await page.click(".atlas-key summary");
  assert((await page.innerText(".atlas-key")).includes("最近一次"));
  await page.click(".atlas-key summary");
  await page.click("[data-filter='2']");
  assert.equal(await status("timestamp"), "new");
  const branch = page.locator(".branch:has([data-view=timestamp])");
  await page.click("[data-view=timestamp]");
  assert.equal(await status("timestamp"), "seen");
  await page.click(".map-detail [data-pause]");
  assert.equal(await status("timestamp"), "seen");
  assert.equal(
    await page.locator("[data-view=timestamp] .excluded").count(),
    1,
  );
  assert.match(await branch.innerText(), /练 2 题/);
  await branch.locator(".practice").click();
  await page.waitForSelector(".round-head");
  assert.deepEqual((await state(page)).branch.ids, [
    "clock-synchronization",
    "time-alignment",
  ]);
  await page.goBack();
  await page.waitForSelector(".map-detail");
  assert.equal(await active(), "总线与状态");
  await page.click(".map-detail [data-pause]");
  assert.match(await branch.innerText(), /3 题/);
  await page.locator(".map-detail .notes").first().locator("summary").click();
  await page.reload();
  await page.waitForSelector(".map-detail");
  assert.equal(await page.locator(".map-detail .notes[open]").count(), 1);
  assert(await page.isVisible(".map-detail .branch-label"));
  for (const mode of ["light", "dark"]) {
    await page.emulateMedia({
      reducedMotion: mode === "light" ? "reduce" : "no-preference",
    });
    await page.click("#theme");
    for (const width of [
      320, 345, 375, 390, 430, 600, 720, 721, 768, 1024, 1440,
    ]) {
      await page.setViewportSize({ width, height: 810 });
      await page.evaluate(
        () =>
          new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve)),
          ),
      );
      await fits(page);
      await checkBranches();
      assert(
        await page
          .locator(".filters button")
          .evaluateAll((btns) =>
            btns.every(
              (el) =>
                el.scrollWidth <= el.clientWidth + 1 && el.clientHeight >= 36,
            ),
          ),
      );
    }
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector(".map-detail", { state: "detached" });
  assert.equal(
    await page.evaluate(() => document.activeElement.dataset.view),
    "timestamp",
  );
  await page.setViewportSize({ width: 320, height: 727 });
  await branch.locator(".practice").click();
  await page.waitForSelector(".round-head");
  await checkMembership();
  await fits(page);
  assert.equal(
    (await page.innerText(".round-head .back")).trim(),
    "返回学习线",
  );
  await graded(page, "branch", true);
  await page.click("#submit");
  await page.click(".back");
  await page.waitForSelector(".atlas");
  assert(await branch.evaluate((b) => b.classList.contains("recent-branch")));
  assert.equal(await active(), "总线与状态");
  assert.match(await branch.innerText(), /继续 2 题/);
  await jump(page, "map");
  assert.match(await page.innerText(".atlas-resume"), /多源对时/);
  assert.equal(await active(), "总线与状态");
  await page.click("[data-resume]");
  await page.waitForSelector(".round-head");
  assert.equal((await state(page)).branch.pending.id, "clock-synchronization");
  for (const ok of [true, false]) {
    await graded(page, "branch", ok);
    await page.click("#submit");
  }
  await page.click(".finish [data-nav=map]");
  await page.waitForSelector(".atlas");
  assert.equal(await status("time-alignment"), "due");
  assert.equal(await status("timestamp"), "seen");
  await page.click("[data-view=timestamp]");
  await page.click('.map-detail [data-nav^="reverse/"]');
  await page.waitForSelector(".round-head");
  await checkMembership();
  await fits(page);
  await graded(page, "single", true);
  await page.click("#submit");
  await page.click(".finish [data-nav=map]");
  await page.waitForSelector(".map-detail");
  assert.equal(await status("timestamp"), "mastered");
  assert.match(await branch.innerText(), /已掌握 1 \/ 3/);
  await page.click("[data-filter='3']");
  await page.click("[data-view=toppra]");
  await page.click('.map-detail [data-nav^="field/"]');
  await page.waitForSelector(".round-head");
  await graded(page, "case", true);
  await page.click("#submit");
  await page.click(".finish [data-nav=map]");
  await page.waitForSelector(".map-detail");
  assert.equal(
    await page.getAttribute("[aria-expanded=true][data-view]", "data-view"),
    "toppra",
  );
  assert.equal(await active(), "模型与控制");
  await page.goForward();
  await page.waitForSelector(".round-head");
  await page.goBack();
  await page.waitForSelector(".map-detail");
  assert.equal(await active(), "模型与控制");
  await page.context().close();
  console.log(
    "两种主题、11 种宽度、跨列重排、续练、分支反馈、单题结算、暂停恢复与键盘焦点通过",
  );
}

async function mapContinuity(browser) {
  const problems = [];
  const check = (ok, label, actual) => {
    if (!ok) problems.push(`${label} · ${JSON.stringify(actual)}`);
  };
  const page = await open(browser, 1440, 900, "#map");
  const original = await state(page);
  const xy = async () =>
    page.locator(".branch").evaluateAll((bs) =>
      bs.map((b) => {
        const { x, y, width, height } = b.getBoundingClientRect();
        return [x, y + scrollY, width, height];
      }),
    );
  const before = await xy();
  await page.click("[data-view=hysteresis]");
  const after = await xy();
  check(
    before[1][0] === after[1][0] && after[1][1] === after[0][1],
    "刚展开迟滞，右栏错位",
    [before[1], after[1]],
  );
  await page.click("[data-close]");
  for (const [kind, button] of [
    ["field", true],
    ["reverse", false],
  ]) {
    await page.goto(base + "#map");
    await page.waitForSelector(".atlas");
    const node = page.locator("[data-view=stiffness]");
    if ((await node.getAttribute("aria-expanded")) !== "true")
      await node.click();
    const practice = page.locator(`.map-detail [data-nav^="${kind}/"]`);
    await practice.scrollIntoViewIfNeeded();
    const oldY = await page.evaluate(() => scrollY);
    await practice.click();
    await page.waitForSelector(".round-head");
    if (button) await page.click(".back");
    else await page.goBack();
    await page.waitForSelector(".atlas,.single-head");
    const now = await page.evaluate(() => [
      location.hash,
      document.querySelector("[data-view][aria-expanded=true]")?.dataset.view,
      scrollY,
    ]);
    check(
      now[0] === "#map" &&
        now[1] === "stiffness" &&
        Math.abs(oldY - now[2]) < 3,
      kind + " 练习后位置丢失",
      { oldY, now },
    );
  }
  await page.goto(base + "#map");
  await page.click('[data-filter="2"]');
  await page.click('[data-nav="branch/timestamp"]');
  await page.waitForSelector(".round-head");
  await page.click(".back");
  await page.waitForSelector(".atlas");
  const active = await page.getAttribute(
    "[data-filter][aria-pressed=true]",
    "aria-label",
  );
  check(active === "总线与状态", "多源对时返回，筛选错误", active);
  assert.deepEqual((await state(page)).daily, original.daily);
  await page.context().close();
  assert.deepEqual(problems, []);
  console.log("学习线，双列、现场题返回、反向类比后退、分支筛选和滚动位置通过");
}

async function course(browser) {
  const { projects, paths } = require("./robot-map.json");
  const books = require("./books.json");
  const page = await open(browser, 390, 844, "#explore");
  const before = await state(page);
  const tap = async (s) => page.locator(s).first().click();
  const hash = async (path) =>
    page.waitForFunction((path) => location.hash === "#" + path, path);
  const record = () =>
    page.evaluate(() =>
      JSON.parse(localStorage.getItem("reflex.knowledge.v1") || "{}"),
    );
  const checkText = async () => {
    assert.doesNotMatch(
      await page.innerText("main"),
      /\b(?:undefined|NaN|P[01]|[LSR]\d{2,3})\b/,
    );
    await fits(page);
  };
  await tap('[data-nav="domains"]');
  await page.waitForSelector(".robot-area");
  await page.selectOption(".area-filter", "P0");
  await tap('.robot-area[data-area="操作与交互"] summary');
  await tap('.course-tabs [data-nav="domains/tasks"]');
  await page.waitForSelector(".system-card");
  assert.equal(await page.locator(".system-card").count(), projects.length);
  await tap('.course-tabs [data-nav="domains/routes"]');
  assert.equal(await page.locator(".route-ref").count(), paths.length);
  await checkText();
  await tap('.course-tabs [data-nav="domains"]');
  await page.waitForSelector('.robot-area[data-area="操作与交互"][open]');
  assert.equal(await page.inputValue(".area-filter"), "P0");
  await tap(".map-up .book-back");
  await hash("explore");
  await tap('[data-nav="books"]');
  await page.waitForSelector(".shelf-group");
  for (const [i, b] of books.entries()) {
    await page.setViewportSize(
      [
        { width: 320, height: 650 },
        { width: 390, height: 844 },
        { width: 1080, height: 760 },
      ][i % 3],
    );
    await tap(`.volume[data-nav="book/${b.id}"]`);
    await page.waitForSelector("#book-start");
    const tabOffset = async () =>
      page.locator(".book-tabs").evaluate((t) => t.getBoundingClientRect().top);
    const pos = await tabOffset();
    await tap('[data-book-tab="concepts"]');
    assert(Math.abs((await tabOffset()) - pos) < 1);
    const subjects = await page
      .locator(".point-row")
      .evaluateAll((rows) => rows.map((r) => r.dataset.nav.split("/")[1]));
    const expected = new Set(
      b.paths.flatMap((id) => paths.find((x) => x.id === id).ids),
    );
    assert.deepEqual(new Set(subjects), expected);
    assert.equal(subjects.length, expected.size);
    await checkText();
    if (!i) {
      await tap(".chapter-group[open] summary");
      await tap(".chapter-group:nth-child(2) summary");
      await tap(".chapter-group:nth-child(2) .point-row");
      await page.waitForSelector("[data-topic]");
      if (!(await page.isVisible("#show-back")))
        await tap(".topic-practice summary");
      await page.waitForSelector("#show-back");
      await tap("#show-back");
      await page.check("#self-check");
      assert.match(await page.innerText(".map-up .book-back"), /返回词本/);
      await tap(".map-up .book-back");
      await hash("book/" + b.id + "/concepts");
      await page.waitForSelector(".point-flag.checked");
      assert.deepEqual(
        await page
          .locator(".chapter-group")
          .evaluateAll((ls) => ls.map((el) => el.open)),
        [false, true],
      );
      assert.match(await page.innerText(".book-meta"), /已自测 1/);
    }
    await tap('[data-book-tab="cases"]');
    await checkText();
    assert.equal(
      await page.locator(".case-link").count(),
      b.paths.length + b.tasks.length,
    );
    if (!i) {
      const path = paths.find((p) => p.id === b.paths[0]);
      await tap(".case-link");
      await page.waitForSelector(".route-quiz");
      assert(
        await page.evaluate(
          () =>
            document.querySelector(".route-quiz").getBoundingClientRect().top <
            innerHeight / 2,
        ),
      );
      await tap(`[data-respond="${(path.check.answer + 1) % 3}"]`);
      await page.waitForSelector(".chosen-wrong");
      await page.reload();
      await page.waitForSelector(".wrong-choice");
      await tap(".map-up .book-back");
      await hash("book/" + b.id + "/cases");
      await page.waitForSelector(".case-link .error");
      await tap(".case-link");
      await tap("[data-restart]");
      await tap(`[data-respond="${path.check.answer}"]`);
      await page.goBack();
      await page.waitForSelector(".case-link .active");
      assert.match(await page.innerText(".book-meta"), /已答对 1/);
    }
    await tap('[data-book-tab="field"]');
    await tap(".book-back");
    await page.waitForSelector(".bookshelf");
  }
  await tap('nav [data-nav="explore"]');
  await tap('.plan-jump[data-nav="domains"]');
  await tap('.course-tabs [data-nav="domains/tasks"]');
  await tap('[data-nav="domains/S03"]');
  await tap('[data-nav="domains/L09/S03"]');
  await page.waitForSelector("[data-station]");
  const id = await page.getAttribute("[data-station]", "data-station");
  await tap("[data-station]");
  await page.waitForSelector(`[data-topic="robot:${id}"]`);
  if (!(await page.isVisible("#show-back"))) await tap(".topic-practice summary");
  await tap("#show-back");
  await tap("[data-step-move]");
  await page.waitForSelector(".path-position");
  await tap(".map-up .book-back");
  await hash("domains/L09/S03");
  await page.waitForSelector("[data-station]");
  await tap(".map-up .book-back");
  await hash("domains/S03");
  let total = 0;
  for (const [i, node] of [...projects, ...paths].entries()) {
    await page.setViewportSize(
      [
        { width: 320, height: 620 },
        { width: 360, height: 740 },
        { width: 390, height: 844 },
        { width: 1365, height: 740 },
      ][i % 4],
    );
    await page.goto(base + "#domains/" + node.id);
    await page.waitForFunction(
      (t) => document.querySelector(".route-page h1")?.textContent === t,
      node.title,
    );
    await checkText();
    if (node.ids)
      assert.equal(
        await page.locator("[data-station]").count(),
        node.ids.length,
      );
    else
      assert.equal(
        await page.locator(".steps button").count(),
        node.stages.length,
      );
    if (await page.locator("[data-restart]").count())
      await tap("[data-restart]");
    for (const [j, q] of (node.checks || [node.check]).entries()) {
      const pane = `[data-step="${j}"]`;
      assert.equal(await page.textContent(pane + " h2"), q.question);
      await tap(`${pane} [data-respond="${q.answer}"]`);
      await page.waitForSelector(`${pane}.correct`);
      assert(
        (await page.textContent(pane)).includes(q.options[q.answer].reason),
      );
      total++;
      if (!i && !j) {
        await page.reload();
        await page.waitForSelector('[data-step="1"] h2');
      }
      await checkText();
    }
    const picks = (await record()).checks["robot:" + node.id];
    assert.equal(picks.length, node.checks?.length || 1);
    assert.equal(picks[0].question, (node.checks?.[0] || node.check).question);
  }
  assert.equal(total, 42);
  assert.deepEqual((await state(page)).daily, before.daily);
  await tap("#streak");
  await tap('[data-nav="domains/review"]');
  await page.waitForSelector(".course-record");
  assert.equal(
    await page
      .locator(".course-record .route-ref,.course-record .system-card")
      .count(),
    34,
  );
  await page.context().close();
  console.log(
    "全部 13 本的知识点、综合题、返回现场，26 条路径、8 个任务与 42 题逐个作答、错选重试、跨页进度隔离通过",
  );
}

async function storageFailure(browser) {
  for (const mode of ["broken", "blocked", "full", "legacy"]) {
    const p = await browser.newPage({ viewport: { width: 320, height: 640 } });
    p.setDefaultTimeout(5500);
    p.on("pageerror", (err) => errors.push(err.message));
    await p.addInitScript((mode) => {
      if (mode === "broken") localStorage.setItem("robotStudy", "{damaged");
      if (mode === "legacy")
        localStorage.setItem("robotStudy", JSON.stringify({ days: [] }));
      if (mode === "blocked")
        Object.defineProperty(window, "localStorage", {
          get() {
            throw new DOMException("Blocked", "SecurityError");
          },
        });
      if (mode === "full")
        Storage.prototype.setItem = () => {
          throw new DOMException("Full", "QuotaExceededError");
        };
    }, mode);
    await p.goto(base);
    await p.waitForSelector(".challenge");
    if (mode === "legacy")
      assert.equal(await p.isVisible("#save-warning"), false);
    else await p.waitForSelector("#save-warning");
    await p.click(".opt");
    await p.click("#submit");
    await p.waitForSelector(".feedback");
    await p.click("#submit");
    await p.waitForSelector(".challenge,.study");
    if (mode === "broken")
      assert.equal(
        await p.evaluate(() => localStorage.getItem("robotStudy")),
        "{damaged",
      );
    if (mode === "legacy")
      assert.equal((await state(p)).daily.results.length, 1);
    await p.context().close();
  }
  console.log("损坏记录不覆盖、存储禁用和写满仍可继续、旧记录补缺通过");
}

(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    if (process.argv.includes("--course")) {
      await course(browser);
      return assert.deepEqual(errors, []);
    }
    if (process.argv.includes("--books")) {
      await scenarioBooks(browser);
      return assert.deepEqual(errors, []);
    }
    await mapContinuity(browser);
    await atlasStudy(browser);
    if (process.argv.includes("--lines")) return assert.deepEqual(errors, []);
    await storageFailure(browser);
    await course(browser);
    await catalogAndRecords(browser);
    await mastery(browser);
    await reachLab(browser);
    await scenarioBooks(browser);
    await pausing(browser);
    await daily(browser);
    await sweep(browser, "field");
    await sweep(browser, "reverse");
    await upgrade(browser);
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
})();
