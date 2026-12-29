import assert from "node:assert/strict";
import { validate, review, queue, searchCards } from "./core.mjs";
import words from "./words.json" with { type: "json" };
validate(words);
assert.throws(() => validate(words[0], words));
assert.throws(() => validate({ ...words[0], criterion: "这是一条定义" }));
let r,
  day = "2026-12-26";
for (const interval of [1, 3, 7, 14, 30, 30]) {
  r = review(r, true, day);
  assert.equal((Date.parse(r.due) - Date.parse(day)) / 86400000, interval);
  day = r.due;
}
r = review(r, false, "2026-12-31");
assert.equal(r.due, "2027-01-01");
const w = words.at(-1);
const p = { [w.id]: review(r, true, "2026-12-31", true) };
assert.equal(p[w.id].wrong, false);
assert(!queue(words, p, "2026-12-31").includes(w.id));
assert.equal(queue(words, p, "2027-01-01")[0], w.id);
assert.equal(review(p[w.id], true, r.due).level, 0);
console.log("词库、跨年、复习间隔、错题重刷通过");

import {
  makeQuestion,
  nextQuestion,
  questionContent,
  reverseDeck,
  scoreAnswer,
  originalKinds,
} from "./core.mjs";
import { readFileSync } from "node:fs";

const assertUnique = (items) => assert.equal(new Set(items).size, items.length);
const seedIds = [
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
];
assert(seedIds.every((id) => words.some((w) => w.id === id)));
const drawings = readFileSync(new URL("./scenes.svg", import.meta.url), "utf8");
// Extensions can use the stock illustration and legacy card format.
const seeds = words.filter((w) => drawings.includes('id="' + w.id + '"'));
assert.equal(new Set(seeds.map((w) => w.branch)).size >= 21, true);
assert.ok(seeds.length >= 68);
for (const k of [
  "analogy",
  "example",
  "cue",
  "intuition",
  "boundary",
  "life_title",
  "robot_title",
]) {
  assertUnique(seeds.map((w) => w[k]));
}
assertUnique(seeds.map((w) => w.reverse.question));
assertUnique(seeds.flatMap((w) => w.reverse.choices.map((c) => c.why)));
for (const w of seeds) {
  assert.ok(drawings.includes('id="' + w.id + '"'));
  for (const k of ["analogy", "example", "cue", "intuition", "boundary"])
    assert.ok(w[k]?.length > 10, w.id + ": " + k);
  assert(
    !w.reverse.choices.some(
      (v) => v.text === w.analogy || v.text === w.example,
    ),
  );
  for (const kind of ["field", "reverse", "match", ...originalKinds]) {
    const q = makeQuestion(w, seeds, kind, 0);
    const c = questionContent(q, w, words);
    assert.equal(
      q.kind,
      (w.usage && originalKinds.includes(kind)) ||
        (w.training === "decision" && kind !== "reverse")
        ? "field"
        : kind,
    );
    if (originalKinds.includes(q.kind))
      assert(
        q.ids.every((id) => {
          const other = words.find((v) => v.id === id);
          return !other.usage && !other.training;
        }),
      );
    assert.equal(c.choices.length, 4);
    assertUnique(c.choices);
    assert(c.prompt?.length);
    const correct = q.ids.indexOf(c.correct);
    assert(correct >= 0);
    const expected =
      q.kind === "field"
        ? w.field.choices[w.field.answer]
        : kind === "reverse"
          ? w.reverse.choices[w.reverse.answer].text
          : kind === "match"
            ? w.cue
            : kind === "identify"
              ? w.criterion
              : w.term_en;
    assert.equal(c.choices[correct], expected);
    if (q.kind === "fill") assert(c.prompt.includes("______"));
    if (!["field", "reverse"].includes(q.kind))
      assert(
        q.ids.every((id) => words.find((x) => x.id === id).line === w.line),
      );
  }
}
const sample = seeds[0];
for (const change of [
  { answer: 4 },
  { answer: -1 },
  { answer: "0" },
  { answer: null },
  { question: " " },
  { choices: sample.reverse.choices.slice(0, 3) },
  { choices: Array(4).fill(sample.reverse.choices[0]) },
  {
    choices: [
      { text: "missing explanation" },
      ...sample.reverse.choices.slice(1),
    ],
  },
]) {
  assert.throws(() =>
    validate({ ...sample, reverse: { ...sample.reverse, ...change } }),
  );
}
const legacy = Object.fromEntries(
  Object.entries(sample).filter(
    ([k]) =>
      ![
        "analogy",
        "example_title",
        "life_title",
        "robot_title",
        "cue",
        "intuition",
        "boundary",
        "reverse",
        "field",
        "branch",
        "training",
      ].includes(k),
  ),
);
validate(legacy);
for (const kind of ["field", "reverse", "match", "identify"]) {
  const q = makeQuestion(legacy, [legacy], kind, 0);
  assert.equal(q.kind, "criterion");
  assert.equal(questionContent(q, legacy, [legacy]).choices.length, 1);
}
const session = {
  ids: queue(seeds, {}, "2026-12-26").slice(0, 10),
  mode: "daily",
  results: [],
};
const kinds = [];
for (let i = 0; i < 10; i++) {
  const q = nextQuestion(session, seeds, {});
  kinds.push(q.kind);
  session.results.push(true);
}
assert.equal(kinds.filter((k) => k === "field").length, 4);
assert.equal(kinds.filter((k) => k === "match").length, 1);
assert.equal(kinds.filter((k) => k === "reverse").length, 1);
assert.equal(kinds[0], "field");
assert(originalKinds.every((k) => kinds.includes(k)));
const practiceState = { p: {}, transfers: {} };
const touched = [];
for (let round = 0; round < Math.ceil(seeds.length / 10); round++) {
  const ids = reverseDeck(seeds, practiceState.transfers).slice(
    0,
    Math.min(10, seeds.length - touched.length),
  );
  const s = { ids, mode: "reverse", results: [] };
  for (const id of ids) {
    const q = nextQuestion(s, seeds, practiceState.p);
    assert.equal(q.kind, "reverse");
    const w = seeds.find((v) => v.id === q.id);
    q.pick = w.reverse.answer;
    s.pending = q;
    scoreAnswer(practiceState, s, q.pick, day);
    touched.push(id);
    s.results.push(true);
  }
}
assert.equal(touched.length, seeds.length);
assertUnique(touched);
assert.deepEqual(practiceState.p, {});
const one = {
  mode: "single",
  pending: {
    id: sample.id,
    kind: "reverse",
    pick: (sample.reverse.answer + 1) % 4,
  },
};
scoreAnswer(practiceState, one, sample.reverse.answer, "2026-12-26");
assert.equal(practiceState.p[sample.id].due, "2026-12-27");
assert.equal(practiceState.p[sample.id].wrong, true);
const retry = nextQuestion(
  { ids: [sample.id], mode: "wrong", results: [] },
  words,
  practiceState.p,
);
assert.equal(retry.kind, "reverse");
one.pending.pick = sample.reverse.answer;
scoreAnswer(practiceState, one, sample.reverse.answer, "2026-12-26");
assert.equal(practiceState.p[sample.id].due, "2026-12-27");
assert.equal(practiceState.p[sample.id].wrong, false);
console.log(
  "双向迁移、选项与解释、7 种题型、专项全题覆盖、旧卡兼容和错题间隔通过",
);

import { hysteresis } from "./core.mjs";
for (const [low, mid, high] of [
  [18, 20, 22],
  [0.03, 0.05, 0.08],
]) {
  for (const initial of ["low", "high"]) {
    for (const value of [low, mid, high]) {
      assert.equal(hysteresis(initial, value, low, high), initial);
    }
  }
  assert.equal(hysteresis("low", high + 0.01, low, high), "high");
  assert.equal(hysteresis("high", low - 0.01, low, high), "low");
}

const coverage = queue(seeds, {}, day);
assertUnique(coverage);
assertEqualSet(
  coverage,
  seeds.map((w) => w.id),
);
function assertEqualSet(a, b) {
  assert.deepEqual(new Set(a), new Set(b));
}
assert(
  new Set(
    coverage.slice(0, 10).map((id) => seeds.find((w) => w.id === id).branch),
  ).size >= 9,
);
assertUnique(seeds.map((w) => w.field.question));
for (const w of seeds) {
  const f = w.field;
  assert.match(f.english, /[A-Za-z]/);
  assert.ok(f.next.length > 5 && f.why.length > 8);
  assert(!f.question.includes("最像"));
  assert(!w.reverse.question.includes("最像"));
  const state = { p: {}, transfers: {} };
  const round = { mode: "branch", ids: [w.id], results: [] };
  const question = nextQuestion(round, seeds, state.p);
  assert.equal(question.kind, "field");
  const content = questionContent(question, w, seeds);
  assert.equal(content.given, f.given);
  assert.equal(
    content.choices[question.ids.indexOf(content.correct)],
    f.choices[f.answer],
  );
  round.pending = question;
  question.pick = f.answer;
  scoreAnswer(state, round, content.correct, "2026-12-26");
  assert.deepEqual(state.p, {});
  assert.equal(state.applied[w.id].hits, 1);
  question.pick = (f.answer + 1) % 4;
  scoreAnswer(state, round, content.correct, "2026-12-26");
  assert.equal(state.p[w.id].due, "2026-12-27");
  assert.equal(queue(seeds, state.p, "2026-12-27")[0], w.id);
  assert.equal(
    nextQuestion({ ...round, mode: "wrong" }, seeds, state.p).kind,
    "field",
  );
  question.pick = f.answer;
  scoreAnswer(state, round, content.correct, "2026-12-26");
  assert.equal(state.p[w.id].due, "2026-12-27");
  assert.equal(state.p[w.id].wrong, false);
}
for (const change of [
  { answer: 5 },
  { answer: "3" },
  { given: null },
  { why: " " },
  { question: 1 },
  { next: "" },
  { english: " " },
  { choices: ["1", "1", "2", "3"] },
  { plot: { ...sample.field.plot, points: [2, 22] } },
  { plot: { ...sample.field.plot, values: [0, 0] } },
]) {
  assert.throws(() =>
    validate({ ...sample, field: { ...sample.field, ...change } }),
  );
}
const { points, values, low, high } = sample.field.plot;
assert.deepEqual(
  points.map((i) => values[i]),
  [0.09, 0.02],
);
const works = sample.field.choices.map((s) => {
  const [start, stop] = s.split("/").map(Number);
  return (
    [low, high].every(
      (v) =>
        hysteresis("low", v, stop, start) === "low" &&
        hysteresis("high", v, stop, start) === "high",
    ) &&
    hysteresis("low", 0.09, stop, start) === "high" &&
    hysteresis("high", 0.02, stop, start) === "low"
  );
});
assert.deepEqual(
  works,
  sample.field.choices.map((_, i) => i === sample.field.answer),
);
assert.throws(() =>
  validate({ ...sample, field: { ...sample.field, pitfalls: ["错误"] } }),
);
assert.throws(() => validate({ ...legacy, training: "decision" }));
const jitter = seeds.find((w) => w.id === "jitter").field;
assert.equal(
  Math.max(...jitter.plot.values.map((v) => Math.abs(v - jitter.plot.target))) +
    " ms",
  jitter.choices[jitter.answer],
);
console.log("现场判断、图表读数、分支练习与导入校验通过");

const ordinary = seeds.filter((w) => w.usage);
assert(ordinary.length >= 26);
for (const id of [
  "command-interface",
  "state-interface",
  "build-artifact",
  "job-dependency",
])
  assert(ordinary.some((w) => w.id === id));
const usageCard = structuredClone(ordinary[0]);
delete usageCard.term_en;
delete usageCard.field.english;
validate(usageCard);
for (const kind of originalKinds) {
  const item = makeQuestion(usageCard, [usageCard], kind, 0);
  assert.equal(item.kind, "field");
}
assert.throws(() => validate({ ...usageCard, usage: null }));
assert.throws(() => validate({ ...usageCard, aliases: "search" }));
assert.throws(() => validate({ ...usageCard, field: null }));
console.log("惯用写法免翻译、过滤英文干扰项与纯中文用法卡通过");
for (const query of [
  "state_interface",
  "state interface",
  "state-interface",
  "状态接口",
  "读反馈",
]) {
  assert.deepEqual(
    searchCards(seeds, query).map((w) => w.id),
    ["state-interface"],
  );
}
assert.equal(searchCards(seeds, "CI/CD").length, 2);
assert.equal(
  searchCards(seeds, "command_interface")[0].id,
  "command-interface",
);
assert.equal(searchCards(seeds, "interface").length, 3);

import {
  prepareBooks,
  bookPlan,
  bookProgress,
  bookSections,
} from "./books.mjs";
import catalog from "./books.json" with { type: "json" };
import areas from "./domains.json" with { type: "json" };
import { updateRound } from "./core.mjs";
const bookArt = readFileSync(new URL("./books.svg", import.meta.url), "utf8");
const books = prepareBooks(catalog, words);
assert.equal(books.length, 13);
for (const b of books) {
  assert(b.ids.length >= 7 && b.ids.length <= 10);
  assert.ok(b.takeaway.length > 20);
  assertUnique(b.ids);
  assert(b.ids.every((id) => words.find((w) => w.id === id)?.field));
  assert(bookArt.includes(`id="${b.id}"`));
}
assert.equal(new Set(books.flatMap((b) => b.ids)).size, 68);
const firstBook = books[0];
assert.deepEqual(
  prepareBooks(
    [
      { ...firstBook, id: "constructor" },
      { ...firstBook, id: "bad/name" },
    ],
    words,
  ),
  [],
);
assert.equal(prepareBooks([firstBook, firstBook], words).length, 1);
assert.equal(
  prepareBooks(
    catalog,
    words.filter((w) => w.id !== firstBook.ids[0]),
  )[0].ids.length,
  firstBook.ids.length - 1,
);
assert.equal(prepareBooks(catalog, []).length, 0);
const bookState = { p: {}, applied: {}, bookRounds: {} };
const mainPlan = bookPlan(firstBook, bookState);
const sessionBook = { ...mainPlan, mode: "book", results: [] };
bookState.bookRounds.collision = sessionBook;
sessionBook.pending = nextQuestion(sessionBook, words, bookState.p);
assert.equal(sessionBook.pending.kind, "field");
const question = words.find((w) => w.id === sessionBook.pending.id).field;
sessionBook.pending.pick = question.answer;
scoreAnswer(bookState, sessionBook, question.answer, "2026-12-26");
assert.deepEqual(bookState.p, {});
assert.equal(bookProgress(firstBook, bookState.applied).passed, 1);
assert.equal(
  bookPlan(firstBook, bookState).resume.pending.pick,
  question.answer,
);
bookState.applied["continuous-collision"] = { ok: true };
assert.equal(
  bookPlan(books[1], bookState).ids.length,
  books[1].ids.filter((id) => !bookState.applied[id]?.ok).length,
);
assert.equal(
  bookPlan(firstBook, bookState).resume.ids.length,
  firstBook.ids.length - 1,
);
for (const id of firstBook.ids) bookState.applied[id] = { ok: true };
sessionBook.results = firstBook.ids.map(() => true);
delete sessionBook.pending;
assert(bookPlan(firstBook, bookState).replay);
assert.equal(
  bookPlan(firstBook, bookState, true).resume.results.length,
  firstBook.ids.length,
);
assert.equal(
  bookPlan({ ...firstBook, ids: firstBook.ids.slice(1) }, bookState, true)
    .resume,
  undefined,
);
const allMapped = areas.flatMap((area) => area.domains).flatMap((g) => g.ids);
assertUnique(allMapped);
assertEqualSet(
  allMapped,
  seeds.map((w) => w.id),
);
assert.deepEqual(areas.map((area) => area.title), [
  "本体与运动", "感知与定位", "规划与控制", "操作与交互", "具身智能", "系统工程",
]);
assert(areas.every((area) => area.hint && area.domains.length));
assert(areas[1].domains.some((m) => m.id === "navigation"));
assert(areas[3].domains.some((m) => m.id === "interaction"));
assertUnique(areas.flatMap((area) => area.domains.map((m) => m.id)));
assert.equal(areas.flatMap((area) => area.domains).length, 20);
console.log("词本引用、跨本进度、题库更新、20 个模块覆盖与无重复计数通过");
const r1 = {
  ids: ["a", "b", "c"],
  results: [true],
  pending: { id: "b", pick: 0 },
};
updateRound(r1, ["a", "b", "c", "d", "e"], { a: true, b: true, c: true });
assert.deepEqual(r1.ids, ["a", "b", "d"]);
assert.equal(r1.pending.pick, 0);
const r2 = { ids: ["a", "b", "c"], results: [false], pending: { id: "b" } };
updateRound(r2, ["a", "d", "c"], { b: true });
assert.deepEqual(r2.ids, ["a", "c", "d"]);
assert.equal(r2.pending, undefined);
const due = { level: -1, due: day };
assert.deepEqual(
  queue(
    [{ id: "recovered" }, { id: "wrong" }],
    { recovered: { ...due, wrong: false }, wrong: { ...due, wrong: true } },
    day,
  ),
  ["wrong", "recovered"],
);
console.log("移出后不重复计分、补全题数与未订正错题优先通过");

import { angles, positions } from "./reach.mjs";

const close = (actual, expected) =>
  assert(Math.abs(actual - expected) < 1e-7, `${actual} vs ${expected}`);
for (const [long, short] of [
  [30, 20],
  [26, 22],
  [25, 25],
  [20, 30],
]) {
  for (let n = 0; n <= 550; n++) {
    const d = n / 10;
    const { theta, phi, r, can, miss } = angles(long, short, d);
    const { joint, tip } = positions(long, short, theta, phi);
    close(Math.hypot(...joint), long);
    close(Math.hypot(tip[0] - joint[0], tip[1] - joint[1]), short);
    close(tip[0], r);
    close(tip[1], 0);
    close(Math.abs(tip[0] - d), miss);
    assert.equal(can, d >= Math.abs(long - short) && d <= long + short);
  }
}
assert.equal(angles(30, 20, 5).miss, 5);
assert.equal(angles(26, 22, 5).can, true);
console.log(
  "平面双连杆覆盖内圈、外圈、两端点、等长与交换杆长，2204 个目标的正逆解一致",
);

import { progressFor, evidence } from "./progress.mjs";
const miniId = "toppra",
  tgt = words.find((c) => c.id === miniId);
const seenOnce = { p: {}, viewed: { [miniId]: "2026-12-26" } };
assert.deepEqual(evidence(tgt, seenOnce), {
  seen: true,
  used: false,
  both: false,
  repeated: false,
});
assert.deepEqual(progressFor(words, seenOnce).needScenario, [tgt]);
assert.deepEqual(progressFor(words, { paused: { [miniId]: true } }).seen, []);
function tryOnce(kind, correct = true, day = "2026-12-26") {
  scoreAnswer(
    seenOnce,
    {
      mode: kind === "field" ? "case" : "single",
      pending: { id: miniId, kind, pick: correct ? 0 : 1 },
    },
    0,
    day,
  );
}
tryOnce("field");
assert.deepEqual(progressFor(words, seenOnce).needTransfer, [tgt]);
tryOnce("reverse");
tryOnce("field");
assert.deepEqual(evidence(tgt, seenOnce), {
  seen: true,
  used: true,
  both: true,
  repeated: false,
});
tryOnce("field", true, "2026-12-27");
assert.deepEqual(progressFor(words, seenOnce).repeated, [tgt]);
tryOnce("field", false, "2026-12-27");
assert.equal(evidence(tgt, seenOnce).both, false);
assert.equal(evidence(tgt, seenOnce).repeated, false);
assert.equal(seenOnce.p.toppra.due, "2026-12-28");
assert.deepEqual(
  evidence(tgt, {
    applied: { toppra: { ok: true, attempts: 1 } },
    transfers: { toppra: { ok: true, attempts: 2 } },
  }),
  { seen: true, used: true, both: true, repeated: false },
);
for (const key of ["what", "why", "how", "deeper"]) {
  assert(seeds.every((w) => w.guide?.[key].trim().length > 4));
  assert.throws(() =>
    validate({ ...tgt, guide: { ...tgt.guide, [key]: " " } }),
  );
}
for (const url of [
  "javascript:void(0)",
  "/path",
  "https://person@www.invalid",
  "http://example.org",
  ["https://test.com"],
])
  assert.throws(() => validate({ ...tgt, guide: { ...tgt.guide, url } }));
for (const k of ["gmo", "leso", "fcl", "toppra"]) {
  const w = searchCards(words, k.toUpperCase())[0];
  assert.equal(w.id, k);
  assert.equal(w.training, "decision");
  assert.equal(w.usage.label, k.toUpperCase());
  assert.equal(makeQuestion(w, words, "identify", 0).kind, "field");
  assert.equal(makeQuestion(w, words, "reverse", 0).kind, "reverse");
  assert(w.guide.url.startsWith("https://"));
}
assert.equal(searchCards(words, "TOPP-RA")[0].id, "toppra");
console.log("入门指南、缩写搜索、掌握证据、跨日复验和旧进度兼容通过");

import {
  makeMap,
  openRecords,
  levelFor,
  countDone,
  priorityFor,
  searchMap,
  prepareConcepts,
  moduleKey,
} from "./knowledge.mjs";
import { explain, matchReading, readingLink } from "./reflex.mjs";
import { readings } from "./readings.mjs";
import aiMap from "./ai-map.json" with { type: "json" };
import robotMap from "./robot-map.json" with { type: "json" };
import pilot from "./ai-031.json" with { type: "json" };

const aiPlan = makeMap(aiMap),
  robotPlan = makeMap(robotMap, areas);
assert.equal(aiPlan.parts.size, 104);
assert.equal(robotPlan.parts.size, 195);
assert.deepEqual(
  aiPlan.modules.map((m) => m.items.length),
  [9, 11, 9, 13, 15, 12, 10, 11, 7, 7],
);
assert.equal(
  aiPlan.modules.filter((m) => m.priority === "P0").flatMap((m) => m.items)
    .length,
  65,
);
const items = aiPlan.modules.flatMap((m) => m.items);
const robotGuides = readings.filter((r) => r.domain === "机器人");
assertUnique(readings.map((r) => r.id));
assert.equal(robotGuides.length, words.length + robotPlan.parts.size);
assertUnique(readings.map((r) => r.question));
for (const { item, mod } of robotPlan.parts.values()) {
  assert.equal(item.reading?.term_zh, item.term_zh, item.id);
  assert.equal(item.reading.term_en, item.term_en, item.id);
  assert.equal(item.reading.module, mod.title, item.id);
  assert.notEqual(item.reading.question, item.front, item.id);
}
for (const w of words) assert.ok(robotGuides.some((r) => r.id === w.id), w.id);
for (const r of robotGuides) {
  const topic = robotPlan.parts.get(r.id);
  const route = (topic ? "domains/" : "library/") + r.id;
  if (topic) {
    assert.equal(topic.item.reading, r);
    assert.equal(searchMap(robotPlan, r.question)[0].item.id, r.id);
  }
  for (const k of ["question", "lead", "point", "explanation", "caution", "limit", "more", "how"])
    assert.ok(r[k]?.trim(), r.id + " " + k);
  const html = explain(r.id);
  assert.ok(html.includes(r.question), r.id);
  assert.doesNotMatch(html, /待补充|查看背面|本题|参考答案|undefined|TODO/);
  // A training card and a map chapter can share a name. Preserve both routes.
  const direct = matchReading(r.term_zh);
  assert.equal(direct, robotGuides.find((x) => x.term_zh === r.term_zh).id);
  if (direct !== r.id) {
    assert.ok(searchMap(robotPlan, r.term_zh).some(({ item }) => item.id === r.id));
  }
  assert.ok(readingLink(matchReading(r.question)).includes(`data-nav="${route}"`), r.id);
}
console.log("机器人 68 个训练概念与 195 个知识点的讲解和跳转通过");
const aiGuides = readings.filter((r) => r.domain === aiMap.title);
assert.equal(aiGuides.length, items.length);
assert.equal(new Set(aiGuides.map((r) => r.id)).size, items.length);
assert.equal(new Set(aiGuides.map((r) => r.question)).size, items.length);
for (const item of items) {
  const r = item.reading;
  assert.equal(r?.term_zh, item.term_zh, item.id);
  assert.equal(r.module, aiPlan.parts.get(item.id).mod.title);
  for (const k of ["question", "lead", "point", "explanation", "caution", "limit", "more", "how"])
    assert.ok(r[k]?.trim(), item.id + " " + k);
  const html = explain(item.id);
  assert.ok(html.includes(r.question));
  assert.doesNotMatch(html, /待补充|查看背面|本题|参考答案|undefined|TODO/);
  assert.equal(matchReading(item.term_zh), item.id);
  assert.equal(searchMap(aiPlan, r.question)[0].item.id, item.id);
}
console.log("104 篇独立讲解、10 个模块、中文检索和问题检索通过");
assert.equal(items.filter((x) => x.scenario).length, 1);
assert.equal(items.filter((x) => x.back != null).length, 0);
assert.equal(aiPlan.parts.get("079").mod.id, "04");
assert.equal(aiPlan.parts.get("075").mod.id, "05");
assert.deepEqual(
  [...aiPlan.parts.keys()].sort(),
  Array.from({ length: 104 }, (_, i) => String(i + 1).padStart(3, "0")),
);
// All four original columns, in the display order of the source tables.
const transcript = items
  .map((x) => [x.id, x.term_en, x.term_zh, x.front].join("|"))
  .join("\n");
assert.equal(
  Array.from(transcript).reduce(
    (n, c) => (Math.imul(131, n) + c.codePointAt(0)) >>> 0,
    0,
  ),
  701852020,
);
for (const p of [robotPlan, aiPlan]) {
  for (const item of p.parts.values()) {
    assert(item.item.front && item.item.term_zh && item.item.term_en);
    for (const link of item.item.related || []) assert(p.parts.has(link));
  }
  for (const path of [...p.resources, ...p.paths])
    for (const link of path.ids || []) assert(p.parts.has(link));
}
const related = new Set(
  [...robotPlan.parts.values()].flatMap((x) => x.item.words),
);
assert(seeds.every((w) => related.has(w.id)));
for (const id of related) assert(words.find((w) => w.id === id));
for (const q of ["Goal", "goal", "AI:031", "031", "持续目标"])
  assert.equal(searchMap(aiPlan, q)[0].item.id, "031");
assert.equal(searchMap(robotPlan, "R018")[0].item.term_zh, "路径与时间分配");
assert.equal(searchMap(aiPlan, "MCP")[0].item.id, "012");
let memory = new Map();
const storage = {
  getItem: (key) => memory.get(key),
  setItem: (key, value) => memory.set(key, value),
};
const { record, set: markRecord, apply: applyUpdate } = openRecords(storage);
assert.equal(levelFor(record, "ai:031"), "未评估");
markRecord("ratings", "ai:031", 0);
markRecord("answers", "ai:031", "仅本机的练习文本");
assert.equal(levelFor(record, "ai:031"), "L0 未接触");
assert.equal(countDone(aiPlan, record), 0);
markRecord("done", "ai:031", "2026-12-26");
assert.equal(countDone(aiPlan, record), 1);
assert.equal(countDone(robotPlan, record), 0);
const mod = aiPlan.parts.get("031").mod;
markRecord("priority", moduleKey(aiPlan, mod), "P1");
assert.equal(priorityFor(aiPlan, mod, record), "P1");
assert.equal(mod.priority, "P0");
assert.equal(aiPlan.parts.size, 104);
assert.deepEqual(prepareConcepts([pilot, pilot], aiPlan, record), {
  known: ["ai:031"],
  changes: {},
});
const enriched = { ...pilot, back: { evidence: "本机验证样例" } };
const delta = prepareConcepts([enriched, enriched], aiPlan, record);
assert.deepEqual(Object.keys(delta.changes), ["ai:031"]);
applyUpdate(delta.changes);
assert.deepEqual(prepareConcepts(enriched, aiPlan, record).changes, {});
assert.deepEqual(prepareConcepts(pilot, aiPlan, record).changes, {});
assert.equal(openRecords(storage).record.answers["ai:031"], "仅本机的练习文本");
assert.equal(
  openRecords(storage).record.supplements["ai:031"].evidence,
  "本机验证样例",
);
for (const patch of [
  { front: "不同原文" },
  { id: "robot:R031" },
  { id: "ai:999" },
  { id: "__proto__" },
  { back: { answer: "不在可选字段内" } },
])
  assert.throws(() => prepareConcepts({ ...pilot, ...patch }, aiPlan, record));
assert.equal(memory.has("robotStudy"), false);
console.log(
  "104 项 AI 原文、195 项机器人自测、两套编号隔离、清单关联、优先级、自评与幂等补卡通过",
);

import { branchPlan, lineStatus } from "./progress.mjs";
import {
  buildNetwork,
  drillId,
  scoreOf,
  findRoutes,
  answersOf,
  questionsOf,
  newAnswers,
} from "./pathways.mjs";

const routes = buildNetwork(robotPlan);
const sections = books.map((b) => bookSections(b, routes, robotPlan));
assertEqualSet(
  sections.flatMap((s) => s.groups.flatMap((g) => g.items.map((i) => i.id))),
  [...robotPlan.parts.keys()],
);
assertEqualSet(
  books.flatMap((b) => b.paths),
  [...routes.paths.keys()],
);
assertEqualSet(
  books.flatMap((b) => b.tasks),
  [...routes.projects.keys()],
);
for (const [i, s] of sections.entries()) {
  const ids = s.groups.flatMap((g) => g.items.map((i) => i.id));
  assertUnique(ids);
  assert.equal(s.topics, ids.length);
  assert.equal(s.paths.length, books[i].paths.length);
  assert.equal(s.tasks.length, books[i].tasks.length);
  assert.equal(
    s.questions,
    s.paths.length + s.tasks.reduce((k, t) => k + t.checks.length, 0),
  );
}
const five = firstBook.ids.slice(0, 5);
const oldSession = {
  mode: "book",
  contents: five.join(","),
  ids: five,
  pending: { id: five[0], pick: 0 },
  results: [],
};
const more = bookPlan(firstBook, {
  bookRounds: { collision: oldSession },
  applied: { [firstBook.ids.at(-1)]: { ok: true } },
});
assert.deepEqual(more.resume.ids, firstBook.ids.slice(0, -1));
assert.deepEqual(more.resume.pending, oldSession.pending);
assert.equal(oldSession.ids.length, 5);
console.log(
  "13 本词本引用同一套现场题、195 个知识点与 42 道综合题，旧版可续练",
);
assert.equal(routes.paths.size, 26);
assertUnique([...routes.paths.values()].map((p) => p.label));
assert.deepEqual(
  robotPlan.paths.map((p) => p.label),
  "算负载 对坐标 查可达 找目标 验标定 查碰撞 算节拍 看控制 估外力 验接触 查打滑 验映射 配数据 找偏差 查动作 核奖励 看迁移 查定位 验通行 判平衡 查约束 追指令 算时延 查恢复 验版本 查测量".split(
    " ",
  ),
);
assert.equal(routes.projects.size, 8);
assert.equal(routes.byPath.size, routes.paths.size);
assert.deepEqual(
  [...routes.byTopic.keys()].sort(),
  [...robotPlan.parts.keys()].sort(),
);
assert.deepEqual(
  [...robotPlan.parts.keys()].sort(),
  Array.from({ length: 195 }, (_, i) => "R" + String(i + 1).padStart(3, "0")),
);
const checkBank = [...routes.projects.values(), ...routes.paths.values()];
let choices = 0;
for (const n of checkBank) {
  if (n.ids) {
    assert.equal(n.ids.length, n.links.length);
    assertUnique(n.ids);
    assert(n.links.every((l) => l.length >= 10));
    assert(n.output);
    assert(routes.byPath.has(n.id));
  } else {
    assert(n.artifact && n.verify && n.title && n.scene);
    assert.equal(n.checks.length, 2);
    n.stages.forEach((step) => assert(routes.paths.has(step.path) && step.why));
    assertUnique(n.stages.map((s) => s.path));
    n.ai.forEach((id) => assert(aiPlan.parts.has(id)));
  }
  const qs = questionsOf(n);
  for (const q of qs) {
    assert(q.question.endsWith("？"));
    assert(q.options[q.answer]);
    assertUnique(q.options.map((o) => o.label));
    assert.equal(q.options.length, 3);
    for (const o of q.options) {
      choices++;
      assert(o.reason.length > 5 && o.label.trim());
    }
  }
  const picks = qs.map((q) => q.answer);
  const checks = { [drillId(n)]: newAnswers(n, picks) };
  assert.equal(scoreOf(n, { checks }).correct, qs.length);
  assert.deepEqual(answersOf(n, { checks }), picks);
  checks[drillId(n)][0].question += "题干变更";
  assert(!scoreOf(n, { checks }).complete);
}
assertUnique(checkBank.flatMap(questionsOf).map((q) => q.question));
assert.equal(choices, 126);
for (const { item } of robotPlan.parts.values()) {
  assert(item.front.endsWith("？"), item.id);
  for (const field of [
    "judgment",
    "why",
    "how",
    "criterion",
    "pitfall",
    "deeper",
  ]) {
    assert(item.back?.[field]?.trim(), `${item.id} ${field}`);
  }
  assert(!item.related.includes(item.id) && item.related.length >= 1);
  for (const link of item.related)
    assert(robotPlan.parts.get(link).item.related.includes(item.id));
  assert(
    robotPlan.resources.some(
      (r) => r.ids?.includes(item.id) && r.url.startsWith("https:"),
    ),
    item.id,
  );
}
for (const [term, id] of [
  ["GMO", "R165"],
  ["LESO", "R166"],
  ["TCP", "R181"],
  ["CSP", "R194"],
  ["CST", "R194"],
  ["STO", "R186"],
  ["maximum jerk", "R178"],
  ["球面线性插值", "R184"],
  ["controlword", "R193"],
  ["逆动力学", "R183"],
  ["QoS", "R071"],
  ["TOPPRA", "R176"],
  ["FCL", "R016"],
]) {
  assert(
    searchMap(robotPlan, term).some((x) => x.item.id === id),
    term,
  );
}
assert(findRoutes(robotPlan, "夹爪").some((x) => x.id === "S03"));
const ex = { id: "x", field: true, reverse: true },
  ey = { id: "y", field: true },
  ez = { id: "z", field: true },
  todayLine = "2026-12-26";
let trailState = { viewed: {}, applied: {}, transfers: {}, p: {}, paused: {} };
assert.equal(lineStatus(ex, trailState, todayLine), "new");
trailState.viewed.x = todayLine;
trailState.paused.x = true;
assert.equal(lineStatus(ex, trailState, todayLine), "seen");
trailState.applied.x = { ok: true, attempts: 1 };
assert.equal(lineStatus(ex, trailState, todayLine), "seen");
trailState.transfers.x = { ok: true, attempts: 2 };
assert.equal(lineStatus(ex, trailState, todayLine), "mastered");
trailState.p.x = { due: "2026-12-27" };
assert.equal(lineStatus(ex, trailState, "2026-12-27"), "due");
trailState.p.x.wrong = true;
assert.equal(lineStatus(ex, trailState, todayLine), "due");
assert.deepEqual(branchPlan([ex, ey, ez], trailState, todayLine).ids, [
  "y",
  "z",
]);
trailState.branch = {
  ids: ["x", "y", "z"],
  day: todayLine,
  results: [true],
  pending: { id: "y" },
};
trailState.paused.y = true;
const partial = branchPlan([ex, ey, ez], trailState, todayLine);
assert.deepEqual(partial.ids, ["x", "z"]);
assert(!partial.resume.pending);
assert.equal(partial.remaining, 1);
console.log(
  "20 个模块、195 个点、26 条路径、8 个任务、42 道判断及 126 条反馈通过。学习线掌握、到期与暂停续练通过",
);
