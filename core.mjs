export const lines = ["反馈与实时", "总线与状态", "模型与控制", "工程工具"];
export function date(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, 0),
    String(d.getDate()).padStart(2, 0),
  ].join("-");
}
export function review(old, ok, day, practice = false) {
  if (ok && (practice || old?.last === day)) return { ...old, wrong: false };
  const level = ok ? Math.min(4, (old?.level ?? -1) + 1) : -1;
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + ([1, 3, 7, 14, 30][level] || 1));
  return { level, last: day, wrong: !ok, due: d.toISOString().slice(0, 10) };
}
export function queue(words, p, day) {
  const due = words
    .filter((w) => p[w.id]?.due <= day)
    .sort(
      (a, b) =>
        Number(!!p[b.id].wrong) - Number(!!p[a.id].wrong) ||
        Number(p[a.id].level >= 0) - Number(p[b.id].level >= 0) ||
        p[a.id].due.localeCompare(p[b.id].due),
    );
  // Sample different branches before introducing a second card from one.
  const groups = lines.map((line) => {
    const branches = new Map();
    for (const w of words) {
      if (w.line !== line || p[w.id]) continue;
      const name = w.branch || line;
      if (!branches.has(name)) branches.set(name, []);
      branches.get(name).push(w);
    }
    const group = [];
    while (branches.size) {
      for (const [name, cards] of branches) {
        group.push(cards.shift());
        if (!cards.length) branches.delete(name);
      }
    }
    return group;
  });
  const fresh = [];
  const order = [0, 1, 2, 0, 1, 2, 3, 0, 1, 2];
  while (groups.some((g) => g.length))
    for (const i of order) if (groups[i].length) fresh.push(groups[i].shift());
  return [...due, ...fresh].map((w) => w.id);
}
export function validate(data, existing = []) {
  const a = Array.isArray(data) ? data : [data],
    seen = [...existing];
  if (!a.length) throw Error("请至少添加一条");
  a.forEach((w, i) => {
    const fail = (m) => {
      throw Error("第 " + (i + 1) + " 条 · " + m);
    };
    for (const k of [
      "id",
      "term_zh",
      "line",
      "criterion",
      "example",
      "confusable",
      "source",
      "added_at",
    ])
      if (typeof w?.[k] !== "string" || !w[k].trim()) fail("缺少 " + k);
    if (!/^[a-zA-Z0-9_-]+$/.test(w.id) || w.id in Object.prototype)
      fail("请使用英文、数字、短横线或下划线作为 id");
    if ("usage" in w) {
      if (!sentence(w.usage?.label) || !sentence(w.usage?.purpose))
        fail("用法卡需填写常用写法 usage.label 与用途 usage.purpose");
      if (!w.field) fail("用法卡需有可练习的现场题 field");
    }
    if ("training" in w && (w.training !== "decision" || !w.field))
      fail("判断卡 training 请填 decision，并提供现场题");
    if ("guide" in w) {
      for (const key of ["what", "why", "how", "deeper"])
        if (!sentence(w.guide?.[key])) fail("请填写入门说明 guide." + key);
      if (w.guide.url != null) {
        if (!sentence(w.guide.url) || !/^https:\/\//i.test(w.guide.url))
          fail("深入资料请使用公开 HTTPS 链接");
        let link;
        try {
          link = new URL(w.guide.url);
        } catch {
          fail("深入资料链接无效");
        }
        if (link.protocol !== "https:" || link.username || link.password)
          fail("深入资料请使用公开 HTTPS 链接");
      }
    }
    if (
      "aliases" in w &&
      (!Array.isArray(w.aliases) || !w.aliases.every(sentence))
    )
      fail("aliases 需为检索别名数组");
    if (!w.usage || w.term_en != null) {
      if (!sentence(w.term_en) || !/[a-z]/i.test(w.term_en))
        fail("请填写英文术语 term_en");
    }
    if (
      seen.some(
        (v) =>
          v.id === w.id ||
          (w.term_en &&
            v.term_en?.trim().toLowerCase() ===
              w.term_en.trim().toLowerCase()) ||
          (w.usage &&
            v.usage?.label.toLowerCase() === w.usage.label.toLowerCase()),
      )
    )
      fail("编号、英文术语或常用写法重复");
    if (!lines.includes(w.line)) fail("请指定知识线或工程工具");
    if (!/[一-龥]/.test(w.term_zh)) fail("请填写中文说明 term_zh");
    if (
      !/(当|若|如果|时|一旦)/.test(w.criterion) ||
      !/(避免|否则|以免|防止|减少|不然|防震)/.test(w.criterion)
    )
      fail("判据需写出使用条件和后果，例如「当…时，…避免…」");
    if (
      !/^\d{4}-\d\d-\d\d$/.test(w.added_at) ||
      !Number.isFinite(Date.parse(w.added_at)) ||
      new Date(w.added_at).toISOString().slice(0, 10) !== w.added_at
    )
      fail("日期格式应为 YYYY-MM-DD");
    for (const field of [
      "analogy",
      "intuition",
      "boundary",
      "cue",
      "life_title",
      "robot_title",
      "branch",
    ]) {
      if (field in w && !sentence(w[field])) fail(field + " 需要填写文字");
    }
    if ("reverse" in w) {
      if (!w.analogy) fail("反向类比需先填写生活类比 analogy");
      const r = w.reverse;
      if (!sentence(r?.question)) fail("请补充反向类比问题");
      if ("given" in r && !sentence(r.given))
        fail("反向类比的条件需要填写文字");
      if (
        !Array.isArray(r.choices) ||
        r.choices.length !== 4 ||
        !r.choices.every((c) => sentence(c?.text) && sentence(c?.why))
      )
        fail("反向类比需要 4 个选项，每个选项都要有 text 和 why");
      if (new Set(r.choices.map((c) => c.text.trim())).size !== 4)
        fail("反向类比选项重复");
      if (!Number.isInteger(r.answer) || r.answer < 0 || r.answer >= 4)
        fail("answer 是正确选项下标，请填 0 到 3 的整数");
    }
    if ("field" in w) {
      const f = w.field;
      for (const key of ["question", "given", "why", "next"])
        if (!sentence(f?.[key])) fail("请补充现场题 field." + key);
      if ((!w.usage || f.english != null) && !sentence(f.english))
        fail("请补充现场题 field.english");
      if (
        !Array.isArray(f.choices) ||
        f.choices.length !== 4 ||
        !f.choices.every(sentence) ||
        new Set(f.choices.map((s) => s.trim())).size !== 4
      )
        fail("现场题需填写 4 个不同的文字选项");
      if (!Number.isInteger(f.answer) || f.answer < 0 || f.answer > 3)
        fail("现场题正确选项下标应为 0 到 3 的整数");
      if (
        f.pitfalls != null &&
        (!Array.isArray(f.pitfalls) ||
          f.pitfalls.length !== 4 ||
          !f.pitfalls.every((v, i) =>
            i === f.answer ? v === "" : sentence(v),
          ))
      )
        fail("pitfalls 请按选项顺序填写错因，正确项留空字符串");
      if (f.plot && !validPlot(f.plot))
        fail("请检查现场题图表的数值、阈值和标记点");
    }
    seen.push(w);
  });
  return a;
}

function sentence(value) {
  return typeof value === "string" && Boolean(value.trim());
}

// A mention in a worked example should never outrank an interface name.
export function searchCards(cards, query) {
  const normalize = (value) =>
    value
      .toLowerCase()
      .trim()
      .replace(/[\s_\/-]+/g, " ");
  const term = normalize(query);
  if (!term) return cards;
  const exact = [],
    names = [],
    body = [];
  for (const w of cards) {
    const labels = [w.term_en, w.term_zh, w.usage?.label, ...(w.aliases || [])]
      .filter(Boolean)
      .map(normalize);
    if (labels.includes(term)) exact.push(w);
    else if (labels.some((s) => s.includes(term))) names.push(w);
    else if (
      [
        w.line,
        w.branch,
        w.usage?.purpose,
        w.guide?.what,
        w.guide?.why,
        w.guide?.how,
        w.guide?.deeper,
        w.life_title,
        w.robot_title,
        w.analogy,
        w.example,
        w.cue,
        w.intuition,
        w.criterion,
        w.field?.question,
        w.field?.given,
        w.field?.english,
      ].some((s) => s && normalize(s).includes(term))
    )
      body.push(w);
  }
  return exact.length ? exact : [...names, ...body];
}

function validPlot(plot) {
  const { type, unit, values, low, high, points, target } = plot;
  if (
    !sentence(unit) ||
    !Array.isArray(values) ||
    values.length < 2 ||
    values.length > 12 ||
    !values.every((n) => Number.isFinite(n) && n >= 0) ||
    Math.max(...values) <= 0
  )
    return false;
  if (type === "period") return Number.isFinite(target) && target > 0;
  return (
    ["bands", "noise"].includes(type) &&
    Number.isFinite(low) &&
    Number.isFinite(high) &&
    low >= 0 &&
    high > low &&
    Array.isArray(points) &&
    points.length === 2 &&
    points[0] < points[1] &&
    points.every((i) => Number.isInteger(i) && i >= 0 && i < values.length)
  );
}

export const originalKinds = ["criterion", "scene", "identify", "fill"];
const pattern = [
  "field",
  "match",
  "scene",
  "field",
  "criterion",
  "reverse",
  "field",
  "identify",
  "field",
  "fill",
];

export function shuffle(items, random = Math.random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Keep the reverse deck independent of the daily schedule. Cards with fewer
// attempts come first, so short rounds cover the full deck before repeats.
export function reverseDeck(words, stats, kind = "reverse") {
  const available = words.filter((w) => w[kind]);
  const ids = queue(available, {}, date());
  return ids.sort(
    (a, b) => (stats[a]?.attempts || 0) - (stats[b]?.attempts || 0),
  );
}

export function makeQuestion(w, words, kind, index, preview = false) {
  // A decision card tests trade-offs without asking for vocabulary recall.
  if (w.training === "decision") {
    if (kind !== "reverse" || !w.reverse) kind = "field";
    preview = false;
  }
  // An API name or a familiar workflow is tested by what the engineer does.
  // Keep these cards out of vocabulary distractors as well as answer keys.
  if (
    w.usage &&
    !(kind === "reverse" && w.reverse) &&
    !(kind === "match" && w.analogy)
  )
    kind = "field";
  if ((kind === "reverse" || kind === "field") && w[kind]) {
    return {
      id: w.id,
      kind,
      ids: shuffle([0, 1, 2, 3]),
      preview: kind === "reverse" && preview,
    };
  }
  const group = words.filter(
    (v) =>
      v.line === w.line &&
      v.id !== w.id &&
      v.training !== "decision" &&
      (!v.usage || (kind === "match" && w.analogy)),
  );
  if (w.usage && !group.length) return makeQuestion(w, words, "field", index);
  if (
    (kind === "match" && (!w.analogy || !group.length)) ||
    kind === "reverse" ||
    kind === "field"
  ) {
    kind = originalKinds[index % 4];
  }
  if (!group.length && kind === "identify") kind = "criterion";
  const near = (v) =>
    Number(
      w.confusable.includes(v.term_zh) || v.confusable.includes(w.term_zh),
    ) *
      2 +
    Number((w.branch && w.branch === v.branch) || false);
  const pool = shuffle(group).sort((a, b) => Number(near(b)) - Number(near(a)));
  const key =
    kind === "match"
      ? "example"
      : kind === "identify"
        ? "criterion"
        : "term_en";
  const label = (v) => (kind === "match" ? v.cue || v.example : v[key]);
  const unique = new Set([label(w)]);
  const ids = [w.id];
  for (const v of pool) {
    if (unique.has(label(v))) continue;
    unique.add(label(v));
    ids.push(v.id);
    if (ids.length === 4) break;
  }
  if (ids.length === 1 && w.usage)
    return makeQuestion(w, words, "field", index);
  if (ids.length === 1 && ["match", "identify"].includes(kind))
    kind = "criterion";
  return { id: w.id, kind, ids: shuffle(ids) };
}

export function nextQuestion(session, words, p) {
  const index = session.results.length;
  const w = words.find((v) => v.id === session.ids[index]);
  const dedicated = {
    reverse: "reverse",
    single: "reverse",
    field: "field",
    branch: "field",
    book: "field",
    case: "field",
  }[session.mode];
  const kind = dedicated
    ? dedicated
    : session.mode === "wrong" && p[w.id]?.missedKind
      ? p[w.id].missedKind
      : pattern[(index + (session.offset || 0)) % pattern.length];
  return makeQuestion(
    w,
    words,
    kind,
    index,
    !p[w.id] && !dedicated && session.mode !== "wrong",
  );
}

export function questionContent(q, w, words) {
  if (q.kind === "reverse" || q.kind === "field") {
    const item = w[q.kind],
      field = q.kind === "field";
    return {
      title: field ? "现场判断" : "反向类比",
      prompt: item.question,
      task: "",
      given: item.given,
      correct: item.answer,
      choices: q.ids.map((i) =>
        field ? item.choices[i] : item.choices[i].text,
      ),
      long: false,
    };
  }
  const options = q.ids.map((id) => words.find((v) => v.id === id));
  const correct = w.id;
  const types = {
    match: ["场景迁移", w.analogy, "哪种机器人行为与它原理相同？", "example"],
    scene: ["场景选词", w.example, "选出对应的英文术语", "term_en"],
    identify: ["术语辨析", w.term_en, "哪条判据适合这个术语？", "criterion"],
    criterion: ["判据选词", w.criterion, "选择符合判据的英文术语", "term_en"],
    fill: [
      "选词填空",
      w.criterion.replace(/，(避免|减少|以免|防止)/, "，可用 ______，$1"),
      "补全句子中的英文术语",
      "term_en",
    ],
  };
  let [title, prompt, task, key] = types[q.kind];
  if (q.kind === "fill" && !prompt.includes("______"))
    prompt += " 对应术语为 ______。";
  if (options.length === 1) task = "输入英文术语";
  return {
    title,
    prompt,
    task,
    correct,
    choices: options.map((v) =>
      q.kind === "match" ? v.cue || v.example : v[key],
    ),
    long: key !== "term_en",
  };
}

// Extra practice records mistakes, but can never move the next review later.
export function scoreAnswer(state, session, correct, day) {
  const q = session.pending,
    id = q.id,
    old = state.p[id];
  const ok = q.pick === correct;
  if (q.kind === "reverse" || q.kind === "field") {
    const stats =
      q.kind === "field" ? (state.applied ||= {}) : (state.transfers ||= {});
    const before = stats[id] || { attempts: 0, hits: 0 };
    stats[id] = {
      attempts: before.attempts + 1,
      hits: before.hits + Number(ok),
      ok,
      day,
      repeated: !!(
        ok &&
        before.ok &&
        (before.repeated || (before.day && before.day < day))
      ),
    };
  }
  const extra = [
    "reverse",
    "single",
    "branch",
    "case",
    "field",
    "book",
  ].includes(session.mode);
  if (extra && ok && (!old?.wrong || old.missedKind !== q.kind)) return;
  const record = review(old, ok, day, session.mode === "wrong" || extra);
  if (!ok) record.missedKind = q.kind;
  else delete record.missedKind;
  state.p[id] = record;
}

// At either threshold the previous state is retained. Both examples use
// strict switching rules, but the physical meaning of "high" differs.
export function hysteresis(previous, input, lower, upper) {
  if (input < lower) return "low";
  if (input > upper) return "high";
  return previous;
}

// Replenish only unattempted positions. A submitted answer remains in the recap.

export function updateRound(s, available, paused) {
  const cursor = s.results.length + Number(s.pending?.pick != null);
  const answered = s.ids.slice(0, cursor);
  const left = s.ids.slice(cursor).filter((id) => !paused[id]);
  if (answered.length + left.length === s.ids.length) return;
  const fill = available.filter(
    (id) => !answered.includes(id) && !left.includes(id) && !paused[id],
  );
  s.ids = answered.concat(
    left,
    fill.slice(0, s.ids.length - cursor - left.length),
  );
  if (s.pending && s.ids[s.results.length] !== s.pending.id) delete s.pending;
}
