import { readings } from "./readings.mjs";

// Keep the original self-test and import keys separate from the public reading.
const aiReadings = new Map(
  readings.filter((r) => r.domain === "AI 辅助工程").map((r) => [r.id, r]),
);
export const levels = [
  "未接触",
  "能解释",
  "能使用",
  "能判断",
  "能设计",
  "能沉淀为可复用实践",
];
export const backFields = {
  judgment: "参考判断",
  what: "做什么",
  why: "为什么",
  mechanism: "工作原理",
  how: "试一试",
  criterion: "自测标准",
  counterexample: "反例",
  example: "机器人场景",
  pitfall: "容易忽略",
  evidence: "验证证据",
  deeper: "深入方向",
  source: "参考来源",
};
export const keyFor = (plan, item) => plan.id + ":" + item.id;
export const moduleKey = (plan, module) => plan.id + ":module:" + module.id;
export function makeMap(meta, groups) {
  if (!meta) return null;
  const modules = groups
    ? groups.flatMap((g) => g.domains.map((m) => ({ ...m, area: g.title })))
    : meta.id === "ai"
      ? meta.modules?.map((m) => ({
          ...m,
          items: m.items.map((item) => ({ ...item, reading: aiReadings.get(item.id) })),
        }))
      : meta.modules;
  if (!modules?.length) return null;
  const parts = new Map();
  for (const mod of modules) {
    for (const item of mod.items || []) {
      if (parts.has(item.id)) throw Error("清单中的重复编号 " + item.id);
      parts.set(item.id, { item, mod });
    }
  }
  return {
    ...meta,
    modules,
    parts,
    route: meta.id === "ai" ? "ai" : "domains",
  };
}
export function priorityFor(plan, mod, record) {
  return record.priority?.[moduleKey(plan, mod)] || mod.priority;
}
export function countDone(
  plan,
  record,
  items = Array.from(plan.parts.values(), (p) => p.item),
) {
  return items.filter((item) => record.done?.[keyFor(plan, item)]).length;
}
export function levelFor(record, key) {
  const n = record.ratings?.[key];
  return Number.isInteger(n) && n >= 0 && n < levels.length
    ? "L" + n + " " + levels[n]
    : "未评估";
}
const normalize = (s) =>
  String(s || "")
    .toLowerCase()
    .replace(/[ /_:.•·\\-]+/g, "");
export function searchMap(plan, query) {
  const term = normalize(query);
  if (!plan || !term) return [];
  const exact = [],
    names = [],
    other = [];
  for (const hit of plan.parts.values()) {
    const { item, mod } = hit;
    const fields = [
      item.id,
      keyFor(plan, item),
      item.term_en,
      item.display_en,
      item.term_zh,
      ...(item.aliases || []),
    ].map(normalize);
    if (fields.includes(term)) exact.push(hit);
    else if (fields.some((name) => name.includes(term))) names.push(hit);
    else if (
      [item.front, item.practice, item.reading?.question, item.scenario, mod.title, mod.question].some((x) =>
        normalize(x).includes(term),
      )
    )
      other.push(hit);
  }
  return [...exact, ...names, ...other];
}
// Incoming supplements are whitelisted, matched by stable ID and never overwrite
// the front, priority, rating or private answer. A missing back is not a reset.
export function prepareConcepts(input, plan, record) {
  const rows = Array.isArray(input) ? input : [input];
  const updates = {},
    known = new Set();
  for (const [i, row] of rows.entries()) {
    const fail = (msg) => {
      throw Error("第 " + (i + 1) + " 条 · " + msg);
    };
    if (row?.kind !== "concept" || !/^ai:\d{3}$/.test(row.id))
      fail("共学卡需使用 ai:031 这样的稳定编号");
    const found = plan?.parts.get(row.id.slice(3));
    if (!found) fail("未找到目录编号 " + row.id);
    const { item } = found;
    if (
      ["term_en", "term_zh", "front", "scenario"].some(
        (k) => row[k] != null && row[k] !== item[k],
      )
    )
      fail("名称或自测问题与原目录不一致");
    known.add(row.id);
    if (row.back == null) continue;
    if (
      typeof row.back !== "object" ||
      Array.isArray(row.back) ||
      !Object.keys(row.back).length
    )
      fail("背面请填写对象，待补充填 null");
    for (const [key, value] of Object.entries(row.back)) {
      if (
        !Object.hasOwn(backFields, key) ||
        typeof value !== "string" ||
        !value.trim()
      )
        fail("不支持的背面字段或空值 " + key);
      if (updates[row.id]?.[key] && updates[row.id][key] !== value.trim())
        fail("同一编号有冲突的背面内容");
      (updates[row.id] ??= {})[key] = value.trim();
    }
  }
  const changes = {};
  for (const [key, update] of Object.entries(updates)) {
    const old = record.supplements?.[key] || {};
    if (Object.keys(update).some((f) => old[f] !== update[f]))
      changes[key] = { ...old, ...update };
  }
  if (!known.size) throw Error("请至少提供一张共学卡");
  return { known: [...known], changes };
}
export function openRecords(storage) {
  const key = "reflex.knowledge.v1";
  const defaults = {
    done: {},
    ratings: {},
    priority: {},
    answers: {},
    supplements: {},
    checks: {},
  };
  let data;
  try {
    data = JSON.parse(storage.getItem(key) || "{}");
  } catch {
    data = null;
  }
  const record = { ...defaults, ...data };
  function set(area, id, value) {
    if (!data) throw Error("本地记录无法读取，请先备份浏览器数据。");
    const next = { ...record[area] };
    if (value === undefined) delete next[id];
    else next[id] = value;
    storage.setItem(key, JSON.stringify({ ...record, [area]: next }));
    record[area] = next;
  }
  function apply(changes) {
    if (!data) throw Error("本地记录无法读取，请先备份浏览器数据。");
    const next = { ...record.supplements, ...changes };
    storage.setItem(key, JSON.stringify({ ...record, supplements: next }));
    record.supplements = next;
  }
  return { record, set, apply };
}
