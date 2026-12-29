import {
  explain,
  matchReading,
  readingLink,
  readingRoute,
  collisionEntry,
  bandsClue,
} from "./reflex.mjs";
import { makeMap } from "./knowledge.mjs";
import { readings } from "./readings.mjs";
import { createMapUI } from "./knowledge-ui.mjs";
import {
  hysteresis,
  date,
  lines,
  queue,
  validate,
  originalKinds,
  nextQuestion,
  questionContent,
  reverseDeck,
  scoreAnswer,
  searchCards,
  updateRound,
} from "./core.mjs";
import { createLines, fromLines } from "./learning-lines.mjs";
import { progressFor, evidence, branchPlan } from "./progress.mjs";
import { prepareBooks, bookPlan, bookProgress } from "./books.mjs";
const $ = (s) => document.querySelector(s),
  main = $("main");
import { esc, measure, plotFor } from "./lesson-ui.mjs";
const paths = [
  "M3 5h18v14H3ZM7 12h2l2-4 3 8 2-4h2",
  "M3 5l6-2 6 3 6-2v15l-6 2-6-3-6 2ZM9 3v15m6-12v15",
  "M6 3h12v18l-6-4-6 4ZM10 8l4 4m0-4-4 4",
  "M3 4h4v16H3Zm7 0h3v16h-3Zm6 1 3-1 3 15-3 1Z",
  "M21 14A9 9 0 0 1 10 3a9 9 0 1 0 11 11Z",
  "M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1",
  "M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2",
  "M2 12h5l3-9 4 18 3-9h5",
  "M5 12l5 5L20 7",
  "M4 12h16m-6-6 6 6-6 6",
  "M3 7h17l-4-4M21 17H4l4 4M6 4v6m12 4v6",
  "M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9ZM10 21h4",
  "M3 10l9-7 9 7v10H3Zm6 10v-7h6v7",
  "M4 7h16v13H4ZM12 7V3M9 12v2m6-2v2M1 11v5m22-5v5",
  "M6 9l6 6 6-6",
  "M5 5l14 14M5 19 19 5",
  "M3 9v8h4l4 4V5L7 9ZM15 9q3 3 0 6m3-9q6 6 0 12",
  "M20 12H4m6-6-6 6 6 6",
  "M3 7h18m-4-4 4 4-4 4M21 17H3l4-4m-4 4 4 4",
  "M10 17a7 7 0 1 1 0-14 7 7 0 0 1 0 14Zm5-2 6 6",
  "M8 8h12v13H8ZM4 16H3V3h12v2",
  "M3 12h5l3-8 4 16 2-8h4",
  "M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1Zm0 0v14",
  "M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0Zm-5.6-4-2.1 5.8L8 16l2.2-5.8Z",
];
const icon = (i) =>
  `<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${paths[i]}"/></svg>`;

function warnStorage(
  text = "浏览器无法保存进度。可继续练习，离开后本次记录可能丢失。",
) {
  const warning = $("#save-warning");
  warning.textContent = text;
  warning.hidden = false;
}
let storage = null;
try {
  storage = window.localStorage;
} catch {
  warnStorage();
}
let canSave = !!storage;
function loadStudy() {
  const empty = { p: {}, days: [], extra: [] };
  try {
    const raw = storage?.getItem("robotStudy");
    if (raw == null) return empty;
    const saved = JSON.parse(raw);
    if (!saved || typeof saved !== "object" || Array.isArray(saved))
      throw Error();
    const merged = { ...empty, ...saved };
    if (
      !merged.p ||
      typeof merged.p !== "object" ||
      Array.isArray(merged.p) ||
      !Array.isArray(merged.days) ||
      !Array.isArray(merged.extra)
    )
      throw Error();
    return merged;
  } catch {
    // Never replace an unreadable history with a newly created empty round.
    canSave = false;
    warnStorage(
      "本地学习记录无法读取，已保留原数据。仍可练习，本次进度不会保存。",
    );
    return empty;
  }
}
const state = loadStudy();
function save() {
  if (!canSave) return false;
  try {
    storage.setItem("robotStudy", JSON.stringify(state));
    return true;
  } catch {
    warnStorage();
    return false;
  }
}

function theme(dark) {
  document.querySelector('meta[name="theme-color"]').content = dark
    ? "#141f2c"
    : "#f9f8f1";
  document.documentElement.classList.toggle("dark", dark);
  $("#theme").setAttribute("aria-pressed", String(dark));
  $("#theme").innerHTML = icon(dark ? 5 : 4);
}
let mode;
try {
  mode = storage?.getItem("mode");
} catch {
  warnStorage();
}
theme(
  mode ? mode === "dark" : matchMedia("(prefers-color-scheme:dark)").matches,
);
$("#theme").onclick = () => {
  let d = !document.documentElement.classList.contains("dark");
  theme(d);
  try {
    storage?.setItem("mode", d ? "dark" : "light");
  } catch {
    warnStorage();
  }
};
const readList = (url, fallback = []) =>
  fetch(url)
    .then((r) => r.json())
    .catch(() => fallback);
const references = Promise.all([
  readList("books.json"),
  readList("domains.json"),
  readList("robot-map.json", null),
  readList("ai-map.json", null),
]);
let words;
try {
  words = validate(await (await fetch("words.json")).json());
} catch (e) {
  main.textContent = "概念库加载失败 · " + e.message;
  throw e;
}
words.push(...state.extra.filter((w) => !words.some((v) => v.id === w.id)));

const [catalog, domainCatalog, robotData, aiData] = await references;
const robotPlan = makeMap(robotData, domainCatalog),
  aiPlan = makeMap(aiData);
let books = prepareBooks(catalog, words);

const primaryNav = {
  today: ["今日", 0],
  explore: ["探索", 23],
};
const pageNames = {
  today: "今日训练",
  books: "探索",
  map: "学习线",
  ai: "AI 辅助工程",
  domains: "机器人系统工程",
  library: "训练概念",
  wrong: "错题本",
  records: "学习记录",
};
const p = state.p,
  word = (id) => words.find((w) => w.id === id),
  mistakes = () => words.filter((w) => p[w.id]?.wrong);
const maps = createMapUI({
  main,
  icon,
  go,
  entry,
  detail,
  word,
  words,
  getBooks: () => books,
  robot: robotPlan,
  ai: aiPlan,
  storage,
});
state.transfers ||= {};
state.applied ||= {};
state.bookRounds ||= {};

state.paused ||= {};
state.viewed ||= {};
function noteView(w) {
  if (!w || state.viewed[w.id]) return;
  state.viewed[w.id] = date();
  save();
}

const activeWords = () => words.filter((w) => !state.paused[w.id]);
let page, day, session, choice, currentBook;
function start(ids, mode = "daily") {
  return {
    ids,
    mode,
    day: date(),
    results: [],
    offset: state.days.length % 10,
    version: 4,
  };
}
function restore(s) {
  const required = {
    reverse: "reverse",
    single: "reverse",
    case: "field",
    field: "field",
    branch: "field",
    book: "field",
  }[s.mode];
  s.ids = s.ids.filter(
    (id, i) =>
      i < s.results.length || (word(id) && (!required || word(id)[required])),
  );
  const q = s.pending;
  if (!q) return;
  if (!q.kind && q.pick != null) q.kind = originalKinds[s.results.length % 4];
  const w = word(q.id);
  const fixed = ["field", "reverse"].includes(q.kind);
  if (
    !q.kind ||
    s.ids[s.results.length] !== q.id ||
    !w ||
    (q.pick == null && w.training === "decision" && !fixed) ||
    (q.pick == null &&
      originalKinds.includes(q.kind) &&
      (w.usage ||
        w.training === "decision" ||
        q.ids.some(
          (id) => word(id)?.usage || word(id)?.training === "decision",
        ))) ||
    (fixed ? !w[q.kind] : q.ids.some((id) => !word(id)))
  )
    delete s.pending;
}

function pauseText(id) {
  return state.paused[id] ? "已移出 · 恢复" : "已会，不再抽题";
}
function pauseButton(w) {
  return `<button class="pause-card" data-pause="${w.id}" aria-pressed="${!!state.paused[w.id]}" title="日练、混练和分支练习不再自动抽取，仍可在概念库和词本中主动练习">${pauseText(w.id)}</button>`;
}
function pausedCount() {
  return words.filter((w) => state.paused[w.id]).length;
}
function excludePaused() {
  for (const kind of ["daily", "field", "reverse"]) {
    const s = state[kind];
    if (!s || s.results.length === s.ids.length) continue;
    const available =
      kind === "daily"
        ? queue(activeWords(), p, day)
        : reverseDeck(
            activeWords(),
            kind === "field" ? state.applied : state.transfers,
            kind,
          );
    updateRound(s, available, state.paused);
  }
}
main.addEventListener("click", (e) => {
  const b = e.target.closest("[data-pause]");
  if (!b) return;
  const id = b.dataset.pause;
  if (state.paused[id]) delete state.paused[id];
  else state.paused[id] = true;
  excludePaused();
  if (!state.daily.ids.length && !state.days.includes(day))
    state.daily = start(queue(activeWords(), p, day).slice(0, 10));
  save();
  if (location.hash === "#paused") return route();
  if (location.hash === "#map") learningLines.refresh(id);
  for (const control of document.querySelectorAll(`[data-pause="${id}"]`)) {
    control.setAttribute("aria-pressed", String(!!state.paused[id]));
    control.textContent = pauseText(id);
  }
});

const guideKey = "reflex.reader.chapter";
const illustrations = readings.filter((c) => c.caption);

function readingSpotlight() {
  let last;
  try {
    const id = localStorage.getItem(guideKey);
    last = readings.find((c) => c.id === id);
  } catch {}
  const item = last || illustrations[0];
  return `<button class="read-start" data-nav="${readingRoute(item)}">
    <span><small>${last ? "继续阅读" : "精选图解"} · ${esc(item.short)}</small>
    <b>${esc(item.question)}</b></span>${icon(9)}</button>`;
}

function readingTools() {
  const reading = main.querySelector("[data-reading]");
  if (!reading) return;
  const id = reading.dataset.reading;
  try {
    localStorage.setItem(guideKey, id);
  } catch {}
  const i = illustrations.findIndex((c) => c.id === id);
  // A learning path already provides its own previous and next steps.
  if (i < 0 || main.querySelector(".path-position")) return;
  const n = illustrations.length;
  const link = (item, label) =>
    `<button data-illustration data-nav="${readingRoute(item)}" ${item.id === id ? 'aria-current="page"' : ""}>${esc(label)}</button>`;
  main.insertAdjacentHTML("beforeend", `
    <div class="illustration-pager" role="group" aria-label="图解翻页">
      ${link(illustrations[(i + n - 1) % n], "← 上一篇")}
      <details><summary>图解 ${i + 1} / ${n} ${icon(14)}</summary>
        <div>${illustrations.map((item) => link(item, /^[A-Z]+$/.test(item.short) ? item.short + " · " + item.name : item.short)).join("")}</div>
      </details>
      ${link(illustrations[(i + 1) % n], "下一篇 →")}
    </div>`);
}
window.addEventListener("pageshow", (event) => {
  if (!event.persisted) return;
  try {
    const recent = localStorage.getItem("mode");
    if (recent) theme(recent === "dark");
  } catch {}
});
function init() {
  day = date();
  if (state.daily?.day !== day || !state.daily.ids.length)
    state.daily = start(queue(activeWords(), p, day).slice(0, 10));
  // Change only the opening prompt of an unattempted old round.
  if (
    !state.daily.version &&
    state.daily.results.length === 0 &&
    state.daily.pending?.pick == null
  ) {
    state.daily.version = 4;
    delete state.daily.pending;
  }
  restore(state.daily);
  for (const key of ["reverse", "single", "case", "field", "branch"]) {
    if (!state[key]) continue;
    if (state[key].day !== day) delete state[key];
    else restore(state[key]);
  }
  excludePaused();
  save();
}
function go(target, source) {
  if (
    learningLines.navigate(target, route, source) ||
    maps.visit(target, source, route)
  )
    return;
  if (location.hash.slice(1) === target) route();
  else location.hash = target;
}
function branchName(w) {
  return w.branch || w.line;
}
function inBranch(w) {
  return words.filter(
    (v) => v.line === w.line && branchName(v) === branchName(w),
  );
}
function route() {
  learningLines.leave();
  if (day !== date()) init();
  const [path, focus, origin] = location.hash.slice(1).split("/");
  const target = path === "me" ? "records" : path;
  const shelf = ["explore", "books", "book", "drill"].includes(target);
  currentBook = books.find((book) =>
    target === "book" || target === "drill"
      ? book.id === focus
      : (target === "field" || target === "reverse") &&
        book.id === origin &&
        book.ids.includes(focus),
  );
  page =
    shelf || currentBook
      ? "books"
      : ["concepts", "paused"].includes(target)
        ? "library"
        : target === "reverse"
          ? focus
            ? "library"
            : "today"
          : Object.hasOwn(pageNames, target)
            ? target
            : target === "branch" || target === "field"
              ? "map"
              : "today";
  choice = null;
  session = undefined;
  if (target !== "reverse" && page === "today") session = state.daily;
  if (target === "reverse" || target === "field") {
    if (focus && word(focus)?.[target]) {
      page = currentBook ? "books" : fromLines() ? "map" : "library";
      const key = target === "field" ? "case" : "single";
      if (state[key]?.ids[0] !== focus || state[key].results.length)
        state[key] = start([focus], key);
      session = state[key];
    } else {
      const stats = target === "field" ? state.applied : state.transfers;
      const ids = reverseDeck(activeWords(), stats, target);
      if (ids.length) {
        if (!state[target]?.ids.length)
          state[target] = start(ids.slice(0, 10), target);
        session = state[target];
      } else page = "library";
    }
  }
  if (target === "branch" && word(focus)) {
    const plan = branchPlan(inBranch(word(focus)), state, day);
    if (plan.ids.length) {
      state.branch = plan.resume || start(plan.ids, "branch");
      session = state.branch;
    }
  }
  if (target === "drill" && currentBook) {
    const plan = bookPlan(currentBook, state, true);
    session = plan.resume || {
      ...start(plan.ids, "book"),
      contents: plan.contents,
      replay: plan.replay,
    };
    state.bookRounds[currentBook.id] = session;
    restore(session);
    save();
  }
  render(
    ["library", "domains", "records", "ai"].includes(target)
      ? focus
      : undefined,
  );
}
function render(focus) {
  if (day !== date()) return route();
  scrollTo(0, 0);
  main.className = session ? "training" : "collection";

  const section =
    page === "today"
      ? "today"
      : page === "records" ||
          page === "wrong" ||
          location.hash === "#paused" ||
          fromRecords() ||
          page === "map"
        ? "records"
        : "explore";
  $("nav").innerHTML = Object.entries(primaryNav)
    .map(
      ([key, [name, i]]) =>
        `<button data-nav="${key}" ${key === section ? 'aria-current="page" class="active"' : ""}>${icon(i)}<span>${name}</span></button>`,
    )
    .join("");
  let count = 0,
    k = state.days.includes(day) ? 0 : 1;
  while (state.days.includes(date(-k++))) count++;
  $("#streak").innerHTML =
    `<span class="check-ring ${state.days.includes(day) ? "done" : ""}">${icon(state.days.includes(day) ? 8 : 7)}</span><span class="records-label"><b>学习记录</b><span>连续 ${count} 天</span></span>`;
  if (section === "records") $("#streak").setAttribute("aria-current", "page");
  else $("#streak").removeAttribute("aria-current");
  $("#streak").title = state.days.includes(day)
    ? "查看学习记录 · 今日已打卡"
    : "查看学习记录与错题本";
  if (session) quiz();
  else if (currentBook) {
    bookDetail(currentBook);
    maps.restoreView();
  } else {
    browse(focus);
    readingTools();
    if (["domains", "ai", "books", "library"].includes(page))
      maps.restoreView();
  }
  if (session?.mode === "daily")
    main.insertAdjacentHTML(
      "afterbegin",
      `<p class="motto">${icon(21)}把工程原理，练成条件反射。</p>`,
    );
}

const nameOf = (w) => w.usage?.label || w.term_zh;
const subtitle = (w) =>
  w.usage
    ? `<span class="purpose">${esc(w.usage.purpose)}</span>`
    : `<span lang="en">${esc(w.term_en)}</span>`;
function heading(w) {
  return `<div class="concept-head"><h2>${esc(nameOf(w))} ${subtitle(w)}</h2><span class="branch-label">${esc(branchName(w))}</span></div>`;
}
const row = (name, content) =>
  content
    ? `<p class="info"><strong>${name}</strong><span>${measure(content)}</span></p>`
    : "";
const experiment = `
  <section class="experiment" hidden>
    <p>从两侧回到中点，比较同一读数下的状态。</p>
    <div class="meters">
      <label class="meter warm">
        <span>室温 <output aria-live="polite">20°C · 暖气开</output></span>
        <input type="range" aria-label="室温，摄氏度" min="16" max="24" step="1" value="20" data-history="low">
        <small>低于 18°C 开<span>高于 22°C 关</span></small>
      </label>
      <label class="meter">
        <span>关节速率 <output aria-live="polite">0.05 rad/s · 保持</output></span>
        <input type="range" aria-label="关节速率，弧度每秒" min="0" max="0.1" step="0.01" value="0.05" data-history="low">
        <small>低于 0.03 回锁<span>高于 0.08 起拖</span></small>
      </label>
    </div>
    <div class="routes">
      <button data-path="low">从低值升到中点</button>
      <button data-path="high">从高值降到中点</button>
    </div>
  </section>`;
function updateMeter(input) {
  const meter = input.closest(".meter"),
    thermal = meter.classList.contains("warm");
  const value = input.valueAsNumber;
  const result = thermal
    ? hysteresis(input.dataset.history, value, 18, 22)
    : hysteresis(input.dataset.history, value, 0.03, 0.08);
  input.dataset.history = result;
  const readout = thermal
    ? value + "°C · 暖气" + (result === "low" ? "开" : "关")
    : value.toFixed(2) + " rad/s · " + (result === "low" ? "保持" : "拖动");
  input.setAttribute("aria-valuetext", readout);
  meter.querySelector("output").textContent = readout;
}
main.addEventListener("input", (e) => {
  if (e.target.matches(".meter input")) updateMeter(e.target);
});
main.addEventListener("click", (e) => {
  const toggle = e.target.closest("[data-experiment]");
  if (toggle) {
    const lab = toggle.closest(".insight").nextElementSibling;
    lab.hidden = !lab.hidden;
    toggle.setAttribute("aria-expanded", String(!lab.hidden));
    if (!lab.hidden) lab.scrollIntoView({ block: "nearest" });
  }
  const path = e.target.closest("[data-path]");
  if (path) {
    for (const input of path.closest(".experiment").querySelectorAll("input")) {
      input.value = path.dataset.path === "low" ? input.min : input.max;
      updateMeter(input);
      input.value = input.defaultValue;
      updateMeter(input);
    }
  }
});
function insight(w) {
  if (!w.intuition) return "";
  const lab = w.id === "hysteresis";
  return `<div class="insight">${icon(11)}<div>
    ${lab ? `<button data-experiment aria-expanded="false">动手试试 ${icon(14)}</button>` : ""}
    <b>共同机制</b>${esc(w.intuition)}</div></div>${lab ? experiment : ""}`;
}

function quickGuide(w) {
  const g = w.guide;
  if (!g) return "";
  return `<div class="purpose-guide">${row("做什么", g.what)}${row("为什么", g.why)}${row("怎么用", g.how)}</div>`;
}

function extraNotes(w) {
  const g = w.guide;
  const formalName = w.usage
    ? [w.term_zh, w.term_en]
        .filter((v) => v && v.toLowerCase() !== nameOf(w).toLowerCase())
        .join(" · ")
    : "";
  const link =
    typeof g?.url === "string" && /^https:\/\//i.test(g.url)
      ? `<a class="reference" target="_blank" rel="noopener noreferrer" href="${esc(g.url)}">查看原始资料 ↗</a>`
      : "";
  return `<details class="notes deeper"><summary>${g ? "想深入时再看" : w.boundary ? "类比边界与易混概念" : "易混概念与来源"}${icon(14)}</summary>
 ${row("深入时机", g?.deeper)}${row("完整名称", formalName)}
 ${row("易混辨析", w.confusable)}${row("类比边界", w.boundary)}
 <small>概念来源 · ${esc(w.source)}</small>${link}</details>`;
}
const scene = (w, life) => `<section class="scene ${life ? "life" : "robot"}">
 ${life ? lifeArt(w) : robotArt(w)}
 <div class="category">${life ? "生活类比" : "机器人场景"}</div>
 <h3>${esc(life ? w.life_title || "日常观察" : w.robot_title || "工程实例")}</h3>
 <p>${measure(life ? w.analogy : w.example)}</p></section>`;
function pair(w) {
  return `<div class="pair">${scene(w, true)}<span class="across">${icon(18)}</span>${scene(w, false)}</div>${insight(w)}`;
}

function workNote(w) {
  if (!w.field) return "";
  const text = w.field.english
    ? `<div class="handoff"><div><span class="hand-label">给同事或 AI</span><button class="copy" type="button" data-copy>${icon(20)}复制英文</button></div>
     <p lang="en">${measure(w.field.english)}</p><span class="copy-status" role="status"></span></div>`
    : "";
  return `<section class="work-note">
     <h3>${icon(21)}下一步验证</h3><p>${measure(w.field.next)}</p>
     ${text && w.usage ? `<details class="notes optional-language"><summary>英文交接描述${icon(14)}</summary>${text}</details>` : text}
   </section>`;
}

main.addEventListener("click", async (e) => {
  const button = e.target.closest("[data-copy]");
  if (!button || button.disabled) return;
  const container = button.closest(".handoff"),
    sentence =
      container.querySelector("[data-text]") || container.querySelector("p"),
    label = button.innerHTML;
  const status = container.querySelector(".copy-status");
  try {
    await navigator.clipboard.writeText(sentence.textContent);
    button.disabled = true;
    button.innerHTML = icon(8) + "已复制";
    status.textContent = "";
    setTimeout(() => {
      button.disabled = false;
      button.innerHTML = label;
    }, 2200);
  } catch {
    const range = document.createRange();
    range.selectNodeContents(sentence);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    status.textContent = "已选中文字，请手动复制。";
  }
});
function application(w) {
  if (!w.field) return "";
  return `<details class="notes application"><summary>${w.usage ? "现场判断与验证" : "现场用法与英文描述"}${icon(14)}</summary>
      <p>${measure(w.field.question)}</p><p>${measure(w.field.given)}</p>
      ${plotFor(w)}
      ${row("判断", w.field.choices[w.field.answer])}${row("依据", w.field.why)}${workNote(w)}</details>`;
}

function fromRecords() {
  return ["records", "me"].includes(location.hash.split("/")[2]);
}
function detail(w, offer = true) {
  const origin =
    currentBook && currentBook.ids.includes(w.id)
      ? "/" + currentBook.id
      : page === "map" || fromLines()
        ? "/map"
        : page === "records"
          ? "/records"
          : "";
  const links = offer
    ? `${w.field ? `<button data-nav="field/${w.id}${origin}" class="primary">练现场题 ${icon(9)}</button>` : ""}
   ${w.reverse ? `<button data-nav="reverse/${w.id}${origin}" class="${w.field ? "secondary" : "primary"}">反向类比 ${icon(18)}</button>` : ""}`
    : "";
  const principles =
    (w.analogy ? pair(w) : row("机器人场景", w.example)) +
    row("使用判据", w.criterion);
  const lab =
    offer && w.id === "inverse-kinematics"
      ? `<a href="lab.html" class="reference experiment-link">拖动杯子，试试机械臂能否够到 ↗</a>`
      : offer && w.id === "toppra"
        ? `<a href="toppra.html" class="reference experiment-link">试一试，滑台走 60 cm 最快几秒？ ↗</a>`
        : "";
  return `<div class="detail">${heading(w)}${quickGuide(w)}${lab}
  ${offer && !session && page === "library" ? readingLink(w.id) : ""}
  ${links ? `<div class="actions practice-links">${links}</div>` : ""}
  ${offer && w.guide ? `<details class="notes principle"><summary>${w.analogy ? "生活类比与判断依据" : "场景与判断依据"}${icon(14)}</summary>${principles}</details>` : principles}
  ${application(w)}${page === "map" && !session ? maps.wordLink(w) : ""}${extraNotes(w)}${offer ? pauseButton(w) : ""}</div>`;
}
function singleReturn(id) {
  if (fromRecords()) return "records";
  const from = history.state?.catalogFrom;
  return ["library", "explore", "books"].includes(from) ? from : `library/${id}`;
}
function top(s) {
  const n = s.ids.length,
    i = s.results.length;
  const title = {
    daily: "今日训练",
    wrong: "错题重刷",
    more: "到期复习",
    reverse: "反向类比",
    single: "反向类比",
    case: "单题练习",
    field: "现场专项",
    branch: branchName(word(s.ids[0]) || {}),
    book: currentBook?.title,
  }[s.mode];
  const back = fromLines()
    ? "map"
    : currentBook
      ? "book/" + currentBook.id
      : s.mode === "case" || s.mode === "single"
        ? singleReturn(s.ids[0])
        : s.mode === "branch" || s.mode === "field"
          ? "map"
          : "";
  return `<div class="round-head ${back === "map" ? "line-round" : ""}">
     ${back ? `<button class="back" data-nav="${back}" aria-label="返回${currentBook ? "词本目录" : back === "map" ? "学习线" : back === "records" ? "学习记录" : "概念卡"}">${icon(17)}${back === "map" ? "返回学习线" : ""}</button>` : ""}
     <h1>${esc(title)}</h1>
     ${
       n > 1
         ? `<div class="progress" aria-hidden="true">${s.ids.map((_, j) => `<i class="${j < i ? (s.results[j] ? "on" : "fail") : j === i ? "current" : ""}"></i>`).join("")}</div>
       <span class="position" aria-label="第 ${i + 1} 题，共 ${n} 题"><b>${i + 1}</b> / ${n}</span>
       ${!back ? `<span class="duration">${icon(6)}约 ${Math.ceil(n * 0.3)} 分钟</span>` : ""}`
         : ""
     }
   </div>`;
}
const action = (text, disabled = false, shortcut = "") =>
  `<div class="actions advance">${shortcut ? `<span class="shortcut">${shortcut}</span>` : ""}<button class="primary" id="submit" ${disabled ? "disabled" : ""}>${text}</button></div>`;
const enter = "<kbd>Enter</kbd>";
function study(w) {
  return `<section class="card study">${heading(w)}${pair(w)}
    ${action("试试反向类比" + icon(9), false, enter + " 进入练习")}</section>`;
}
function challenge(w, q, c) {
  const rev = q.kind === "reverse",
    field = q.kind === "field",
    typed = q.ids.length === 1,
    hasPlot = field && w.field.plot;
  const clue =
    hasPlot && w.id === "hysteresis"
      ? `<details class="hint"><summary>${icon(11)}两条线怎么读？</summary>
      <div class="clue band-clue">${bandsClue}<p>${measure(w.analogy)}</p></div></details>`
      : w.analogy && q.kind !== "match"
        ? `<details class="hint"><summary>${icon(11)}看类比</summary>
      <div class="clue">${lifeArt(w)}<p>${measure(w.analogy)}</p></div></details>`
        : "";
  const label = rev
    ? w.usage?.label || w.term_zh + " · " + w.term_en
    : branchName(w);
  const lead = rev ? "生活应用" : c.title;
  const heroArt = hasPlot
    ? ""
    : rev
      ? reverseArt(w)
      : q.kind === "match"
        ? lifeArt(w)
        : robotArt(w);
  const given =
    hasPlot && w.id === "hysteresis" && w.field.plot.type === "bands"
      ? measure(c.given).replace(
          "，",
          '<span class="rule-split">，</span><br class="rule-break">',
        )
      : measure(c.given);
  const compact = c.choices.every(
    (s) =>
      [...s].reduce((n, x) => n + (/[\x00-\x7F]/.test(x) ? 0.55 : 1), 0) <= 7.5,
  );
  const short = q.kind === "identify" || field || rev;
  const prompt = measure(c.prompt).replace(
    "______",
    '<span class="blank" aria-label="填空">______</span>',
  );
  return `<section class="card challenge ${hasPlot ? "with-plot" : "illustrated"} ${rev ? "reversal" : ""}">
    <div class="question">
      <div class="tags"><span>${icon(field ? 13 : rev ? 18 : 7)}${esc(lead)}</span>${session.mode === "branch" || session.mode === "book" ? "" : `<span>${esc(label)}</span>`}${clue}</div>
      <div class="story">
       <div><h2 class="prompt ${short ? "" : "reading"}">${prompt}</h2>
       ${c.given ? `<p class="given">${hasPlot ? robotArt(w) : ""}${given}</p>` : ""}
       ${c.task ? `<p class="task">${esc(c.task)}</p>` : ""}</div>
       ${heroArt}
      </div>
      ${hasPlot ? `<div class="instrument">${w.id === "hysteresis" ? robotArt(w) : ""}${plotFor(w)}</div>` : ""}
    </div>
    ${
      typed
        ? `<input id="typed" type="text" aria-label="输入英文术语" autocomplete="off" autocapitalize="none" spellcheck="false" placeholder="输入英文术语">`
        : `<div class="grid ${w.id === "hysteresis" && hasPlot ? "numeric" : ""} ${compact ? "compact" : ""} ${c.long ? "long" : ""}">${c.choices.map((text, i) => `<button class="opt" aria-pressed="false"><kbd>${"ABCD"[i]}</kbd><span>${measure(text)}</span></button>`).join("")}</div>`
    }
    ${action("确认答案" + icon(9), true, (typed ? "" : `<kbd>A</kbd> – <kbd>${"ABCD"[c.choices.length - 1]}</kbd> 选择　`) + enter + " 确认")}
   </section>`;
}
function feedback(w, q, c, last) {
  const ok = q.pick === c.correct,
    rev = q.kind === "reverse",
    field = q.kind === "field";
  const option = (id) => {
    const i = q.ids.indexOf(id),
      right = id === c.correct;
    const meaning =
      !rev && !field && !right && word(id) ? " · " + esc(nameOf(word(id))) : "";
    const why = rev
      ? w.reverse.choices[id].why
      : field
        ? right
          ? w.field.why
          : w.field.pitfalls?.[id]
        : "";
    return `<div class="result-option ${right ? "good" : "bad"}"><span>${ok ? "" : right ? "正确答案" : "你的选择"}${i >= 0 && q.ids.length > 1 ? " " + "ABCD"[i] : ""}</span><b>${esc(c.choices[i] ?? q.typed)}${meaning}</b>${why ? `<p>${measure(why)}</p>` : ""}</div>`;
  };
  const others = rev
    ? `<details class="notes"><summary>其他选项为什么不合适？${icon(14)}</summary>${q.ids.map((id, i) => (id === c.correct || id === q.pick ? "" : `<p><b>${"ABCD"[i]} · ${esc(c.choices[i])}</b><br>${esc(w.reverse.choices[id].why)}</p>`)).join("")}</details>`
    : "";
  const theory = `${row("使用判据", w.criterion)}${row("机器人场景", w.example)}${row("生活类比", w.analogy)}${insight(w)}`;
  return `<section class="card feedback">
    <div class="row answer-head"><div class="verdict ${ok ? "" : "error"}" role="status">${icon(ok ? 8 : 15)}${ok ? "回答正确" : "回答有误"}</div>${pauseButton(w)}</div>
    ${heading(w)}
    ${!ok ? option(q.pick) : ""}${rev || field || !ok ? option(c.correct) : ""}
    <div class="detail">${field || rev ? `${field ? workNote(w) : others}<details class="notes theory"><summary>判据、例子与生活类比${icon(14)}</summary>${theory}</details>` : theory + others + application(w)}${w.guide ? `<details class="notes use-summary"><summary>这个概念怎么用？${icon(14)}</summary>${quickGuide(w)}</details>` : ""}${extraNotes(w)}</div>
    ${action((last ? "查看结果" : "下一题") + icon(9), false, enter + " 继续")}</section>`;
}
function quiz() {
  const s = session,
    i = s.results.length;
  if (i >= s.ids.length) return finish();
  if (!s.pending) {
    s.pending = nextQuestion(
      s,
      ["daily", "field", "reverse"].includes(s.mode) ? activeWords() : words,
      p,
    );
    save();
  }
  const q = s.pending,
    w = word(q.id),
    c = questionContent(q, w, words),
    answered = q.pick != null;
  main.innerHTML =
    top(s) +
    (q.preview
      ? study(w)
      : answered
        ? feedback(w, q, c, i === s.ids.length - 1)
        : challenge(w, q, c));
  const btn = $("#submit"),
    typed = $("#typed");
  document.querySelectorAll(".opt").forEach(
    (b, j) =>
      (b.onclick = () => {
        choice = j;
        document.querySelectorAll(".opt").forEach((x) => {
          x.classList.toggle("selected", x === b);
          x.setAttribute("aria-pressed", String(x === b));
        });
        btn.disabled = false;
      }),
  );
  if (typed) typed.oninput = () => (btn.disabled = !typed.value.trim());
  btn.onclick = () => {
    if (day !== date()) return route();
    if (q.preview) q.preview = false;
    else if (answered) {
      (s.kinds ||= [])[i] = q.kind;
      s.results.push(q.pick === c.correct);
      delete s.pending;
      if (
        i + 1 === s.ids.length &&
        s.mode === "daily" &&
        !state.days.includes(day)
      )
        state.days.push(day);
    } else {
      if (typed) {
        q.typed = typed.value.trim();
        q.pick = q.typed.toLowerCase() === w.term_en.toLowerCase() ? w.id : "!";
      } else q.pick = q.ids[choice];
      scoreAnswer(state, s, c.correct, day);
    }
    choice = null;
    save();
    render();
  };
}
function practice(ids, mode) {
  choice = null;
  session = start(ids, mode);
  render();
}

function recap(s) {
  const cases = s.ids
    .filter((id, i) => s.kinds?.[i] === "field" && word(id)?.field)
    .map(word);
  if (!cases.length) return "";
  const english = cases
    .filter((w) => w.field.english)
    .map((w) => (w.term_en || nameOf(w)) + " · " + w.field.english)
    .join("\n\n");
  return `<details class="notes recap">
      <summary>本轮现场笔记 · ${cases.length} 条验证建议${icon(14)}</summary>
      ${cases.map((w) => row(esc(nameOf(w)), w.field.next)).join("")}
      ${
        english
          ? `<div class="handoff"><div><span class="hand-label">给同事或 AI</span><button type="button" data-copy>${icon(20)}复制全部英文</button></div>
      <p data-text lang="en">${measure(english)}</p><span class="copy-status" role="status"></span></div>`
          : ""
      }
    </details>`;
}
function finish() {
  const s = session,
    remaining = queue(activeWords(), p, day).filter((id) => p[id]);
  const single = ["single", "case"].includes(s.mode),
    rev = ["single", "reverse"].includes(s.mode),
    field = ["branch", "field", "case", "book"].includes(s.mode);
  const kind = rev ? "reverse" : "field",
    stats = rev ? state.transfers : state.applied;
  const available = activeWords().filter((w) => w[kind]),
    seen = available.filter((w) => stats[w.id]?.attempts).length;
  const title = s.ids.length
    ? `答对 ${s.results.filter(Boolean).length} / ${s.results.length} 题`
    : "今天没有到期概念";
  const progress = currentBook && bookProgress(currentBook, state.applied);
  const label =
    s.mode === "book"
      ? currentBook.title
      : rev
        ? "反向类比"
        : field
          ? s.mode === "branch"
            ? branchName(word(s.ids[0]) || {})
            : "现场判断"
          : s.mode === "daily"
            ? "今日训练"
            : "复习记录";
  const message =
    s.mode === "book"
      ? `全本现场题已答对 ${progress.passed} / ${progress.total} 题`
      : rev || field
        ? `已练过 ${seen} / ${available.length} 个概念的${rev ? "反向类比" : "现场题"}`
        : `${state.days.includes(day) ? "今日已打卡 · " : ""}${remaining.length ? "还有 " + remaining.length + " 个到期概念" : "已复习所有到期概念"}`;
  const again =
    !currentBook && mistakes().length
      ? '<button class="secondary" id="retry">重刷错题</button>'
      : "";
  const next = fromLines()
    ? s.mode === "field"
      ? '<button data-nav="map" class="secondary">返回学习线</button><button id="another" class="primary">再练一组</button>'
      : `<button class="primary" data-nav="map">返回学习线 ${icon(9)}</button>`
    : currentBook
      ? `${single ? "" : '<button class="secondary" data-nav="books">换一本</button>'}<button class="primary" data-nav="book/${currentBook.id}">${!single && progress.todo.length ? "回词本补练" : "返回词本"} ${icon(9)}</button>`
      : single
        ? `<button data-nav="${singleReturn(s.ids[0])}" class="primary">${fromRecords() ? "返回学习记录" : "返回概念卡"}</button>`
        : s.mode === "branch"
          ? `<button data-nav="map" class="primary">换个分支 ${icon(9)}</button>`
          : rev || field
            ? '<button data-nav="today" class="secondary">今日训练</button><button id="another" class="primary">再练一组</button>'
            : remaining.length
              ? '<button id="more" class="primary">继续复习</button>'
              : '<button class="primary" data-nav="map">按分支练习</button>';
  main.innerHTML = `<section class="panel finish"><span class="eyebrow">${esc(label)}</span><h1>${title}</h1><p>${message}</p>
    <div class="actions">${again}${next}</div>${s.mode === "book" ? workGuide(currentBook) : ""}${recap(s)}</section>
    ${s.results.length ? `<h2 class="review-title">本轮回顾</h2><div class="list">${s.ids.map((id, i) => (word(id) ? entry(word(id), s.results[i] ? "答对" : "答错") : "")).join("")}</div>` : ""}`;
  if ($("#more"))
    $("#more").onclick = () => practice(remaining.slice(0, 10), "more");
  if ($("#another"))
    $("#another").onclick = () => {
      delete state[kind];
      route();
    };
  if ($("#retry"))
    $("#retry").onclick = () =>
      practice(
        mistakes().map((w) => w.id),
        "wrong",
      );
}
function entry(w, mark = "", open = false) {
  const suffix =
    mark ||
    (p[w.id]?.wrong
      ? "待复习"
      : p[w.id]?.due
        ? "复习 " + p[w.id].due
        : evidence(w, state).both
          ? "能迁移"
          : state.applied[w.id]?.ok
            ? "能判断"
            : state.transfers[w.id]?.ok
              ? "已练类比"
              : state.viewed[w.id]
                ? "已看过"
                : "未练习");
  return `<details class="entry" data-id="${w.id}" ${open ? "open" : ""}><summary>
     <span><b>${esc(nameOf(w))}</b> ${subtitle(w)}</span>
     <small class="${["答错", "待复习"].includes(suffix) ? "error" : ""}"><span>${esc(branchName(w))} · </span>${esc(suffix)}</small>${icon(14)}</summary>
     ${open ? detail(w) : ""}</details>`;
}
function cover(book) {
  const art = book.shelf ? book.id : "generic";
  return `<svg class="book-cover" viewBox="0 0 80 104" aria-hidden="true"><use href="books.svg#${art}"/></svg>`;
}
function bookMeter(book) {
  const { passed, total } = bookProgress(book, state.applied);
  return `<span class="book-meter" aria-label="现场题已答对 ${passed} / ${total} 题">
  <span class="book-bars" aria-hidden="true">${book.ids.map((id) => `<i class="${state.applied[id]?.ok ? "hit" : ""}"></i>`).join("")}</span>
  <span>现场题${passed === total ? "已完成" : " " + passed + " / " + total}</span></span>`;
}

function shelfEntry(b, preview = false) {
  const { topics, questions } = maps.bookCounts(b);
  return `<button class="volume" data-nav="book/${b.id}">
  ${cover(b)}<span class="book-topic"><b>${esc(b.title)}</b><span>${esc(b.id === "collision" ? "仿真能通过，为什么还会撞？" : b.question)}</span></span>
  ${preview ? "" : `<span class="volume-data">${bookMeter(b)}<small>${topics ? `${topics} 个知识点 · ${questions} 道综合题` : ""}</small></span>`}${icon(9)}</button>`;
}
function bookshelf() {
  const groups = [...new Set(books.map((b) => b.shelf || "其他"))];
  return `<section aria-label="场景词本" class="bookshelf">${groups
    .map(
      (g) =>
        `<section class="shelf-group"><h3>${esc(g)}</h3><div class="shelf-books">${books
          .filter((b) => (b.shelf || "其他") === g)
          .map((b) => shelfEntry(b))
          .join("")}</div></section>`,
    )
    .join("")}</section>`;
}
function bookEntry(w, index) {
  const attempt = state.applied[w.id];
  return `<details class="entry lesson" data-id="${w.id}"><summary>
 <i class="chapter" aria-hidden="true">${String(index + 1).padStart(2, "0")}</i>
 <span><b>${esc(nameOf(w))}</b><span class="lesson-question">${measure(w.field.question)}</span></span>
 <small class="${attempt?.ok ? "active" : attempt ? "error" : ""}">${attempt?.ok ? "已答对" : attempt ? "待重练" : "未练"}</small>${icon(14)}
 </summary></details>`;
}
function workGuide(book) {
  if (!book.takeaway) return "";
  return `<div class="handoff guide"><div><span class="hand-label">${esc(book.title)} · 排查思路</span>
 <button type="button" data-copy>${icon(20)}复制</button></div>
 <p>${esc(book.takeaway)}</p><span class="copy-status" role="status"></span></div>`;
}
function bookDetail(book) {
  const plan = bookPlan(book, state);
  const resume = plan.resume;
  const { total, passed } = bookProgress(book, state.applied);
  const title = resume
    ? resume.pending?.pick != null
      ? "继续看解析"
      : "继续练 " + (resume.ids.length - resume.results.length) + " 题"
    : plan.replay
      ? `再练 ${total} 题`
      : passed
        ? `补练 ${plan.ids.length} 题`
        : `开始练 ${total} 题`;
  main.innerHTML = `<section class="book-detail">
 ${maps.backButton("books", "全部场景")}
 <div class="volume-head">${cover(book)}
   <div><h1>${esc(book.title)}</h1><p>${esc(book.goal)}</p>${bookMeter(book)}</div>
 </div>
 ${book.id === "collision" && book.ids.includes("continuous-collision") ? collisionEntry() : ""}
 <div id="book-pane"></div></section>`;

  const base = `<button class="primary" id="book-start">${title}${icon(9)}</button><div class="row book-meta"><h2>现场判断</h2><span>已答对 ${passed} / ${total}</span></div>
  <div class="list">${book.ids.map((id, i) => bookEntry(word(id), i)).join("")}</div>
  ${passed === total ? workGuide(book) : ""}`;
  const pane = $("#book-pane");
  function showBookSection(tab) {
    pane.innerHTML = maps.bookPane(book, tab, base);
    const start = $("#book-start");
    if (start)
      start.onclick = () => {
        if (!resume) delete state.bookRounds[book.id];
        go("drill/" + book.id);
      };
  }
  const tab = location.hash.split("/")[2];
  showBookSection(["concepts", "cases"].includes(tab) ? tab : "field");
  pane.onclick = (e) => {
    const t = e.target.closest("[data-book-tab]");
    if (!t) return;
    const tab = t.dataset.bookTab;
    if (t.getAttribute("aria-pressed") === "true") return;
    history.replaceState(
      { ...history.state, catalogView: null },
      "",
      "#book/" + book.id + (tab === "field" ? "" : "/" + tab),
    );
    const y = t.getBoundingClientRect().top;
    showBookSection(tab);
    const next = pane.querySelector('[aria-pressed="true"]');
    next.focus({ preventScroll: true });
    if (y < 14) next.scrollIntoView({ block: "center" });
  };
}

function searchBox() {
  return `<label class="search">${icon(19)}<input aria-label="搜索概念" placeholder="搜缩写、概念或一个问题" type="search" autocomplete="off"></label>`;
}
function results(cards) {
  return (
    cards.map((w) => entry(w)).join("") ||
    `<p class="no-result">没找到相关概念，试试更短的关键词。</p>`
  );
}
function allScenes() {
  main.innerHTML = `${maps.backButton("explore", "返回探索")}
    <div class="row collection-head"><h1>全部场景</h1></div>
    <details class="field-guide"><summary>按问题查概念</summary>${guideSections()}</details>
    ${bookshelf()}`;
  try {
    fieldPanel().open =
      sessionStorage.getItem("reflex.reader.panel") === "open";
  } catch {}
}

function explore() {
  const preview = ["collision", "drag", "grasp"]
    .map((id) => books.find((b) => b.id === id))
    .filter(Boolean);
  main.innerHTML = `<div class="row collection-head explore-head"><h1>探索</h1>
  <button class="text-link" data-nav="library">训练概念 ${icon(9)}</button></div>
  ${searchBox()}
  <div class="explore-home">
    ${readingSpotlight()}
    ${maps.gateways()}
    <div class="row shelf-title"><h2>从问题出发</h2>
      <button class="text-link" data-nav="books">全部场景 ${icon(9)}</button>
    </div>
    <section class="bookshelf scene-preview" aria-label="推荐场景">
      ${preview.map((b) => shelfEntry(b, true)).join("")}
    </section>
  </div>
  <div class="list search-results"></div><p class="offline-info">已可离线使用 · 进度保存在本机</p>`;
  $(".search input").oninput = (e) => {
    const term = e.target.value.trim();
    $(".explore-home").hidden = !!term;

    if (term === "图解") {
      $(".search-results").innerHTML = illustrations.map((c) => readingLink(c.id)).join("");
      return;
    }
    const match = term && matchReading(term);
    const prompts = term ? maps.search(term, match) : "";
    const hits = term ? searchCards(words, term) : [];
    const vocab = hits.length
      ? `${prompts ? `<h2 class="match-title">训练概念 <small>${hits.length} 个</small></h2>` : ""}${results(hits)}`
      : "";
    const foundBooks = term
      ? books.filter((b) =>
          [b.title, b.question, b.goal].some((s) =>
            s.toLowerCase().includes(term.toLowerCase()),
          ),
        )
      : [];
    const shelves = foundBooks.length
      ? `<div class="found-books">${foundBooks.map((b) => `<button data-nav="book/${b.id}">${icon(3)}${esc(b.title)} · 场景词本 ${icon(9)}</button>`).join("")}</div>`
      : "";
    $(".search-results").innerHTML = term
      ? readingLink(match) + shelves + vocab + prompts || results([])
      : "";
  };
}
const stageLabels = {
  seen: ["已接触", "打开过概念卡，或提交过任意一道相关题。"],
  used: ["能判断", "最近一次现场题答对了。"],
  both: ["能迁移", "最近的现场题和反向类比都答对了。"],
  repeated: ["隔日复验", "两类题都答对，且至少一类在不同日期连续答对过。"],
};
function studyRecords(focus) {
  const stats = progressFor(words, state);
  if (Object.hasOwn(stageLabels, focus)) {
    const [title, definition] = stageLabels[focus];
    const items = stats[focus];
    main.innerHTML = `<button class="book-back" data-nav="records">${icon(17)}学习记录</button>
  <div class="row collection-head"><div><h1>${title}<small>${items.length} 个概念</small></h1><p>${definition}</p></div></div>
  ${items.length ? `<div class="list">${items.map((w) => entry(w)).join("")}</div>` : '<section class="panel empty"><h2>还没有符合条件的概念</h2><button class="primary small" data-nav="today">去练一题</button></section>'}`;
    return;
  }
  const active = (w) => !state.paused[w.id] && !state.p[w.id]?.wrong;
  const transfer = stats.needTransfer.find(active),
    item = transfer || stats.needScenario.find(active);
  const daily = state.daily;
  const done = state.days.includes(day);
  const count = daily.results.length + Number(daily.pending?.pick != null);
  const suggestion = item
    ? {
        path: `${transfer ? "reverse" : "field"}/${item.id}/records`,
        title: `${esc(nameOf(item))} · ${transfer ? "反向类比" : "现场判断"}`,
        question: esc((transfer ? item.reverse : item.field).question),
      }
    : done
      ? {
          path: "explore",
          title: "按场景练习",
          question: "挑一个你想解决的问题。",
        }
      : {
          path: "today",
          title: "今日训练",
          question: count ? "接着上次的进度练习。" : "从一个机器人问题开始。",
        };
  const myLink = (to, i, title, extra) =>
    `<button class="my-item" data-nav="${to}">${icon(i)}<b>${title}</b><span>${extra}</span>${icon(9)}</button>`;
  main.innerHTML = `<div class="row collection-head my-head"><h1>学习记录</h1>
    <button class="text-link" data-nav="today">${done ? "今日已打卡" : daily.ids.length ? `今日 ${count} / ${daily.ids.length} 题` : "今天没有到期题"} ${icon(9)}</button>
 </div>
 <section class="mastery panel">
  <div class="row"><h2>掌握情况</h2><small>共 ${words.length} 个概念</small></div>
  <div class="stages">${Object.entries(stageLabels)
    .map(
      ([key, [label]]) =>
        `<button data-nav="records/${key}"><b>${stats[key].length}</b><span>${label}</span></button>`,
    )
    .join("")}</div>
  <details class="notes"><summary>怎样算掌握？${icon(14)}</summary>
   ${Object.values(stageLabels)
     .map(([title, description]) => row(title, description))
     .join("")}
   <small>各列会重复计入同一个概念。两类题分别看最近一次结果，移出训练不会加分。</small>
  </details>
 </section>
 <button class="next-study" data-nav="${suggestion.path}"><span>${icon(21)}${suggestion.title}</span><b>${suggestion.question}</b>${icon(9)}</button>
 ${maps.recordLinks()}
 <div class="my-items">
  ${myLink("wrong", 2, "错题本", `${mistakes().length} 个待复习`)}
  ${myLink("map", 1, "学习线", `${new Set(words.map(branchName)).size} 个分支`)}
  ${myLink("paused", 3, "已移出训练", `${pausedCount()} 个概念`)}
 </div>`;
}

function browse(focus) {
  if (page === "domains" || page === "ai")
    return maps.show(page === "ai" ? aiPlan : robotPlan, focus);
  if (page === "books") return location.hash === "#books" ? allScenes() : explore();
  if (page === "records") return studyRecords(focus);
  if (page === "map") return learningLines.show();
  const library = page === "library",
    pausedView = location.hash === "#paused";
  const selected = library && focus && word(focus);
  const back =
    library && !pausedView
      ? maps.backButton("explore", "返回探索")
      : `<button data-nav="records" class="book-back">${icon(17)}学习记录</button>`;
  const libraryLink = history.state?.catalogFrom === "library"
    ? ""
    : `<button data-nav="library" class="text-link">训练概念 ${icon(9)}</button>`;
  const reading = selected && explain(selected.id);
  if (reading) {
    main.innerHTML = `<div class="row single-head">${back}${libraryLink}</div>
    <article class="panel reader-panel">${reading}
      <div class="read-practice">
      ${selected.field ? `<button class="secondary" data-nav="field/${selected.id}">练现场题 ${icon(9)}</button>` : ""}
      ${selected.reverse ? `<button class="secondary" data-nav="reverse/${selected.id}">反向类比 ${icon(18)}</button>` : ""}
      </div>
      ${["gmo", "toppra"].includes(selected.id) ? "" : extraNotes(selected)}
    </article>`;
    return;
  }
  if (selected) {
    noteView(selected);
    main.innerHTML = `<div class="row single-head">${back}${libraryLink}</div>
     <section class="single-concept panel">${entry(selected, "", true)}</section>`;
    return;
  }
  const a = pausedView
    ? words.filter((w) => state.paused[w.id])
    : library
      ? words
      : mistakes();
  main.innerHTML = `${back}<div class="row collection-head"><h1>${pausedView ? "已移出训练" : pageNames[page]} <small>${a.length} 个概念</small></h1>
  ${pausedView ? "" : library ? '<button class="secondary small" id="add">＋ 导入 JSON</button>' : a.length ? '<button class="primary small" id="retry">专项重刷</button>' : ""}</div>
  <div id="form"></div><div class="list"></div>`;
  const list = $(".list");
  if (pausedView) {
    list.innerHTML =
      a.map((w) => entry(w)).join("") ||
      `<p class="no-result">没有移出自动训练的概念</p>`;
    return;
  }
  if (!library) {
    list.innerHTML =
      a.map((w) => entry(w)).join("") ||
      `<div class="panel empty">${robotArt({ id: "retargeting" })}<h2>暂无错题</h2><p>答错的概念会在这里集中复习。</p><button class="primary small" data-nav="today">今日训练 ${icon(9)}</button></div>`;
    if ($("#retry"))
      $("#retry").onclick = () =>
        practice(
          a.map((w) => w.id),
          "wrong",
        );
    return;
  }
  $("#form").innerHTML = searchBox();
  list.innerHTML = results(a);
  $(".search input").oninput = (e) => {
    list.innerHTML = results(searchCards(a, e.target.value));
  };
  $("#add").onclick = importForm;
}
main.addEventListener(
  "toggle",
  (e) => {
    const el = e.target;
    if (el.matches("details.hint") && el.open) {
      // If the explanation pushes choices below the mobile bar, keep the hint
      // and the answer area in sight. On shorter screens, the page scrolls.
      const bottom = $("nav").getBoundingClientRect();
      const grid = $(".challenge .grid");
      if (grid && bottom.top > innerHeight / 2) {
        const end = $("#submit") || grid;
        const gap = end.getBoundingClientRect().bottom + 12 - bottom.top;
        const space = el.closest(".tags").getBoundingClientRect().top - 12;
        if (gap > 0 && space > 0) {
          const headerBottom = $("header").getBoundingClientRect().bottom;
          scrollBy(0, Math.min(Math.max(gap, headerBottom), space));
        }
      }
    }
    if (!el.matches("details.entry") || !el.open) return;
    noteView(word(el.dataset.id));
    if (el.querySelector(".detail")) return;
    el.insertAdjacentHTML("beforeend", detail(word(el.dataset.id)));
    const links = el.querySelector(".practice-links");
    if (
      links &&
      !el.closest(".search-results") &&
      links.getBoundingClientRect().bottom > innerHeight - 84
    )
      el.scrollIntoView({ block: "start" });
  },
  true,
);

function importForm() {
  $(".list").replaceChildren();
  $("#form").innerHTML = `<div class="panel importer">
   <p>粘贴一张卡或一个 JSON 数组。请核对类比、判据与来源，只用公开或构造场景。</p>
   <small>旧格式可继续导入。选填 guide 时，依次写做什么、为什么、怎么用、何时深入。现场题和反向题的 answer 从 0 开始。可删除不需要的可选字段。</small>
   <div class="template-tools"><button class="active" id="template">双语卡模板</button><button class="active" id="usage-template">用法卡模板</button><button class="active" id="concept-template">共学卡示例</button><button data-nav="library">取消</button></div>
   <textarea rows="10" aria-label="粘贴 JSON" placeholder="粘贴 JSON"></textarea>
   <button id="preview" class="active">检查并预览</button><div id="result" aria-live="polite"></div></div>`;
  const box = $("textarea"),
    result = $("#result");
  box.oninput = () => result.replaceChildren();
  function template(usage) {
    box.value = JSON.stringify(
      [
        {
          id: "",
          term_zh: "",
          ...(usage
            ? { usage: { label: "", purpose: "" }, aliases: [] }
            : { term_en: "" }),
          line: lines[0],
          branch: "",
          guide: { what: "", why: "", how: "", deeper: "" },
          life_title: "",
          analogy: "",
          robot_title: "",
          example: "",
          cue: "",
          intuition: "",
          criterion: "当…时，…避免…",
          boundary: "",
          confusable: "",
          field: {
            question: "",
            given: "",
            choices: ["", "", "", ""],
            answer: 0,
            why: "",
            next: "",
            ...(!usage && { english: "" }),
          },
          reverse: {
            question: "",
            choices: Array.from({ length: 4 }, () => ({ text: "", why: "" })),
            answer: 0,
          },
          source: "复述",
          added_at: date(),
        },
      ],
      null,
      2,
    );
    box.oninput();
  }
  $("#template").onclick = () => template(false);
  $("#usage-template").onclick = () => template(true);
  $("#concept-template").onclick = async () => {
    const sample = await readList("ai-031.json", null);
    if (!sample) {
      result.textContent = "示例暂时不可用";
      return;
    }
    box.value = JSON.stringify(sample, null, 2);
    box.oninput();
    result.textContent =
      "共学卡按编号匹配。背面未补充时保留 null，不计入日练。";
  };
  $("#preview").onclick = () => {
    try {
      const input = JSON.parse(box.value);
      if (
        (Array.isArray(input) ? input : [input]).some(
          (row) => row?.kind === "concept",
        )
      )
        return maps.preview(input, result);
      const a = validate(input, words);
      result.innerHTML =
        a
          .map(
            (w) =>
              detail(w, false) +
              (w.field
                ? `<strong>${esc(w.field.question)}</strong>
                <p>${measure(w.field.given)}</p>
                ${w.field.choices.map((v, i) => row((i === w.field.answer ? "正确 " : "") + "ABCD"[i], v)).join("")}
                ${row("依据", w.field.why)}${row("验证", w.field.next)}`
                : "") +
              (w.reverse
                ? `<strong>${esc(w.reverse.question)}</strong>
       ${w.reverse.given ? `<p>${measure(w.reverse.given)}</p>` : ""}
       ${w.reverse.choices.map((v, i) => row((i === w.reverse.answer ? "正确 " : "") + "ABCD"[i], v.text + " " + v.why)).join("")}`
                : ""),
          )
          .join("") +
        `<div class="actions"><button id="confirm" class="primary">确认导入 ${a.length} 个概念</button></div>`;
      $("#confirm").onclick = () => {
        state.extra.push(...a);
        if (!save()) {
          state.extra.splice(-a.length);
          result.textContent =
            "未能保存，导入已取消。请保留原 JSON 并检查浏览器存储。";
          return;
        }
        words.push(...a);
        books = prepareBooks(catalog, words);
        init();
        go("library/" + a[0].id);
      };
    } catch (e) {
      result.textContent = e.message;
    }
  };
}
document.addEventListener("click", (e) => {
  const target = e.target.closest("[data-nav]");
  if (target) go(target.dataset.nav, target);
});
document.addEventListener("keydown", (e) => {
  if (
    !$("#submit") ||
    e.repeat ||
    e.isComposing ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (
    e.key === "Enter" &&
    (e.target === document.body || e.target.closest(".opt,#typed,#submit"))
  ) {
    e.preventDefault();
    $("#submit").click();
  } else if (!$("#typed") && /^[1-4a-d]$/i.test(e.key)) {
    document
      .querySelectorAll(".opt")
      [
        /\d/.test(e.key)
          ? Number(e.key) - 1
          : "abcd".indexOf(e.key.toLowerCase())
      ]?.click();
  }
});
window.addEventListener("hashchange", route);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && date() !== day) route();
});
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

const robotShapes = {
  base: ["deadband"],
  joint: [
    "hold",
    "damping",
    "blend",
    "stale-hold",
    "clamping",
    "command-interface",
    "state-interface",
  ],
  grip: ["rate-limiting", "retargeting", "force-feedback", "failure-recovery"],
  camera: ["timestamp", "time-alignment"],
  signals: ["clock-synchronization", "latency", "jitter", "data-collection"],
  bus: ["allowlist", "shared-memory", "zero-copy"],
  tactile: ["tactile-sensing"],
  policy: ["out-of-distribution", "imitation-learning", "action-chunking"],
};
function robotArt(w) {
  const shape = Object.hasOwn(robotShapes, w.robot_art)
    ? w.robot_art
    : Object.keys(robotShapes).find((k) => robotShapes[k].includes(w.id));
  if (shape)
    return `<svg viewBox="0 0 200 130" class="art" aria-hidden="true"><use href="scenes.svg#robot-${shape}"/></svg>`;
  return '<img src="arm.svg" class="art" alt="">';
}
function lifeArt(w) {
  const symbol = artIds.includes(w.id) ? w.id : "default-life";
  return `<svg viewBox="0 0 200 130" class="art" aria-hidden="true"><use href="scenes.svg#${symbol}"/></svg>`;
}
function reverseArt(w) {
  const art = {
    gmo: "gmo",
    leso: "leso",
    fcl: "fcl",
    toppra: "toppra",
    hysteresis: "water-tank",
    jitter: "metronome",
    timestamp: "parcel",
    "time-alignment": "timeline",
    "clock-synchronization": "clock-synchronization",
    "gravity-compensation": "stiffness",
    "inverse-kinematics": "gravity-compensation",
    "mutually-exclusive-group": "mutually-exclusive-group",
    "hand-eye-calibration": "hand-eye-calibration",
    "differential-drive": "car",
    "wheel-odometry": "wheel-odometry",
    "low-pass-filter": "low-pass-filter",
    "backward-difference": "backward-difference",
    "system-identification": "system-identification",
    "time-parameterization": "time-parameterization",
    "build-context": "build-context",
    "bind-mount": "bind-mount",
    "job-dependency": "job-dependency",
    "build-artifact": "build-artifact",
    "forward-kinematics": "forward-kinematics",
    "frame-transform": "frame-transform",
    "impedance-control": "impedance-control",
    "admittance-control": "admittance-control",
    "sim-to-real": "sim-to-real",
    jacobian: "jacobian",
    jerk: "jerk",
    "deadline-miss": "parcel",
    "qos-compatibility": "parcel",
    "pdo-mapping": "pdo-mapping",
    "model-alignment": "model-alignment",
    "interface-claim": "interface-claim",
    "inverse-dynamics": "inverse-dynamics",
  }[w.id];
  return art ? lifeArt({ id: art }) : robotArt(w);
}
const artIds = [
  "water-tank",
  "metronome",
  "timeline",
  "parcel",
  "car",
  "hysteresis",
  "deadband",
  "hold",
  "drag",
  "stiffness",
  "damping",
  "blend",
  "rate-limiting",
  "out-of-distribution",
  "stale-hold",
  "allowlist",
  "clamping",
  "timestamp",
  "clock-synchronization",
  "time-alignment",
  "latency",
  "jitter",
  "command-interface",
  "state-interface",
  "shared-memory",
  "zero-copy",
  "retargeting",
  "tactile-sensing",
  "force-feedback",
  "data-collection",
  "failure-recovery",
  "imitation-learning",
  "action-chunking",
  "inverse-kinematics",
  "gravity-compensation",
  "impedance-control",
  "admittance-control",
  "low-pass-filter",
  "backward-difference",
  "deadline-miss",
  "mutually-exclusive-group",
  "interface-claim",
  "pdo-mapping",
  "qos-compatibility",
  "forward-kinematics",
  "jacobian",
  "singularity",
  "inverse-dynamics",
  "system-identification",
  "time-parameterization",
  "jerk",
  "sim-to-real",
  "model-alignment",
  "hand-eye-calibration",
  "frame-transform",
  "wheel-odometry",
  "differential-drive",
  "build-context",
  "bind-mount",
  "job-dependency",
  "build-artifact",
  "collision-geometry",
  "self-collision",
  "clearance",
  "continuous-collision",
  "planning-scene",
  "configuration-space",
  "rrt",
  "path-cost",
  "gmo",
  "leso",
  "fcl",
  "toppra",
];

const learningLines = createLines({
  main,
  word,
  words,
  branchName,
  inBranch,
  state,
  nameOf,
  icon,
  detail,
  noteView,
});

const fieldPanel = () => document.querySelector(".field-guide");
document.addEventListener(
  "toggle",
  (event) => {
    if (event.target.matches?.(".field-guide")) {
      try {
        sessionStorage.setItem(
          "reflex.reader.panel",
          event.target.open ? "open" : "closed",
        );
      } catch {}
    }
  },
  true,
);
function guideSections() {
  const stories = [
    {
      title: "换了夹爪，没人推也起拖",
      links: [
        ["library/backward-difference", "后向差分"],
        ["library/hysteresis", "迟滞"],
        ["library/gravity-compensation", "重力补偿"],
        ["library/gmo", "GMO"],
        ["library/leso", "LESO"],
      ],
    },
    {
      title: "夹爪明明没碰，为什么这条路过不了？",
      links: [
        ["library/collision-geometry", "碰撞几何体"],
        ["library/fcl", "FCL"],
        ["library/clearance", "最小间隙"],
        ["library/continuous-collision", "CCD"],
        ["library/toppra", "TOPPRA"],
      ],
    },
    {
      title: "能摸到杯子，为什么端不平？",
      links: [
        ["domains/R001", "DOF"],
        ["library/inverse-kinematics", "IK"],
        ["library/jacobian", "雅可比矩阵"],
        ["library/singularity", "运动学奇异位形"],
        ["library/retargeting", "动作重定向"],
      ],
    },
    {
      title: "杯子停着抓得准，一动就抓偏",
      links: [
        ["library/frame-transform", "坐标变换"],
        ["library/hand-eye-calibration", "手眼标定"],
        ["library/clock-synchronization", "时钟同步"],
        ["library/time-alignment", "时间对齐"],
        ["library/latency", "延迟"],
      ],
    },
    {
      title: "同一块垫子，为什么推得越快越硬？",
      links: [
        ["library/stiffness", "刚度"],
        ["library/damping", "阻尼"],
        ["library/impedance-control", "阻抗控制"],
        ["library/admittance-control", "导纳控制"],
        ["library/force-feedback", "力反馈"],
      ],
    },
    {
      title: "看示范学得很好，自己抓却总是偏",
      links: [
        ["library/data-collection", "数据采集"],
        ["library/imitation-learning", "模仿学习"],
        ["library/out-of-distribution", "OOD"],
        ["library/action-chunking", "动作分块"],
        ["library/failure-recovery", "失败恢复"],
      ],
    },
    {
      title: "录包里有图，控制器却说没收到",
      links: [
        ["ai/055", "基于证据的验证"],
        ["ai/022", "上下文工程"],
        ["library/qos-compatibility", "服务质量兼容性"],
        ["ai/102", "录包回放"],
        ["ai/062", "根因分析"],
      ],
    },
    {
      title: "AI 找到说明书，为什么还填错单位？",
      links: [
        ["ai/005", "幻觉"],
        ["ai/028", "RAG"],
        ["ai/003", "上下文窗口"],
        ["ai/004", "上下文压缩"],
        ["ai/025", "上下文交接"],
      ],
    },
    {
      title: "AI 说做完了，凭什么可以收尾？",
      links: [
        ["ai/031", "持续目标"],
        ["ai/034", "验收标准"],
        ["ai/043", "TDD"],
        ["ai/056", "独立验证"],
        ["ai/058", "回归测试"],
      ],
    },
  ];
  return stories
    .map(
      (s) =>
        "<section><h3>" +
        esc(s.title) +
        "</h3><div>" +
        s.links
          .map(
            ([url, label]) =>
              '<button data-nav="' + url + '">' + esc(label) + "</button>",
          )
          .join("") +
        "</div></section>",
    )
    .join("");
}
init();
route();
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  const base = new URL("./", location.href).href;
  navigator.serviceWorker
    .register("./sw.js", { scope: "./", updateViaCache: "none" })
    .then((reg) => {
      // An older controller may still be serving the previous version during an upgrade.
      const verify = async () => {
        if (reg.scope !== base || reg.active?.state !== "activated") return;
        try {
          const keys = await caches.keys();
          if (keys.some((key) => key.startsWith("rr-blue:" + base + ":"))) {
            const cached = await caches.match(
              new URL("readings.mjs", base).href,
            );
            if (cached) document.documentElement.dataset.offline = "ready";
          }
        } catch {}
      };
      const watch = () => {
        const worker = reg.installing || reg.waiting || reg.active;
        worker?.addEventListener("statechange", verify);
        verify();
      };
      reg.addEventListener("updatefound", watch);
      navigator.serviceWorker.addEventListener("controllerchange", verify);
      watch();
      navigator.serviceWorker.ready.then(verify);
    })
    .catch(() => {
      document.documentElement.dataset.offline = "unavailable";
    });
}
