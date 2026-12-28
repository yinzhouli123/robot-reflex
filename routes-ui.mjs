import { caseEvidence } from "./reflex.mjs";
import { bookSections } from "./books.mjs";
import { esc, measure } from "./lesson-ui.mjs";
import {
  buildNetwork,
  findRoutes,
  drillId,
  scoreOf,
  answersOf,
  newAnswers,
  questionsOf,
} from "./pathways.mjs";

const illustrations = [
  '<path d="M7 4h30M15 4v8l-6 6v13l5 4m15-31v8l6 6v13l-5 4M16 18h12l-2 19h-8zM19 12h6"/><path class="accent" d="M9 26h7m12 0h7M18 33h8"/>',
  '<rect x="15" y="12" width="14" height="20" rx="4"/><path d="M3 34Q8 4 21 4t20 31M5 38h33"/><path class="accent" d="M35 31l6 4 1-7M3 34h.1"/>',
  '<path d="M5 36h23M13 35l-4-17L24 9l10 11M28 26l6-6h7M5 18h8M24 5v8"/><circle cx="14" cy="32" r="3"/><path class="accent" d="M23 29H6m4-4-4 4 4 4"/>',
  '<path d="M10 5v34m12-34v34m12-34v34" stroke-dasharray="2 4"/><path d="M3 13h8l6-6 6 12 5-6h13M3 31h15l4-6h7l5 6h7"/><path class="accent" d="M10 9v8m12 10v8m12-26v8"/>',
  '<path d="M5 13V6h8m18 0h8v7m0 18v7h-8m-18 0H5v-7m7-14 10-6 10 6v11l-10 6-10-6z"/><path class="accent" d="m12 17 10 6 10-6M22 23v11"/>',
  '<path d="M5 37V8h17v13h17V8M5 37h34v-6M14 28h10"/><path class="accent" d="M13 13v10q0 5 5 5h14l-3-3m3 3-3 3"/>',
  '<path d="M5 37h34m-31-4h9l4-12-7-8m20 20h-8l-1-12 5-8M14 13h16M22 5v8"/><path class="accent" d="M22 15v21m-4-4 4 4 4-4" stroke-dasharray="3 3"/>',
  '<path d="M3 14h8V6h12v8h18M3 30h18v-8h12v8h8m-30 5V19m22 16v3"/><path class="accent" d="M11 37h10m-7-3-3 3 3 3m4 0 3-3-3-3"/>',
];
function diagram(id) {
  const path = illustrations[Number(id?.slice(1)) - 1];
  return path
    ? `<svg class="system-glyph" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`
    : "";
}
export function createRoutes({
  robot,
  ai,
  record,
  main,
  icon,
  write,
  backButton,
  byId,
}) {
  const network = buildNetwork(robot);
  const $ = (s) => main.querySelector(s);
  const trail = (name) => `${name}`.replace(/^#/, "").split("/");
  const routeOf = (id, from) => `domains/${id}${from ? "/" + from : ""}`;
  const suffix = (p) => (p ? "/" + p.id : "");
  const mark = (node) => {
    const s = scoreOf(node, record);
    if (!s.count) return "";
    const done = s.complete && s.correct === s.total;
    return `<span class="route-result ${done ? "passed" : ""}">${done ? "答对" : s.complete ? "待重试" : `已答 ${s.count}/${s.total}`}</span>`;
  };
  const progress = (path) =>
    path.ids.filter((id) => record.done["robot:" + id]).length;
  function tabs(selected) {
    return `<div class="course-tabs" role="group" aria-label="机器人清单视图">${[
      ["domains", "综合任务", network.projects.size],
      ["domains/routes", "学习路径", network.paths.size],
      ["domains/topics", "知识点", robot.parts.size],
    ]
      .map(
        ([hash, label, n]) =>
          `<button data-nav="${hash}" ${selected === hash ? 'aria-current="page"' : ""}>${label} <small>${n}</small></button>`,
      )
      .join("")}</div>`;
  }
  function projectCard(node) {
    return `<button class="system-card" data-nav="domains/${node.id}">${diagram(node.id)}<span><small>${esc(node.group)} · ${node.stages.length} 条路径 ${mark(node)}</small><b>${esc(node.title)}</b></span>${icon(9)}</button>`;
  }
  const pathInfo = (path) =>
    progress(path)
      ? `已自测 ${progress(path)}/${path.ids.length}`
      : `${path.ids.length} 个知识点`;
  function pathCard(node, from) {
    return `<button class="route-ref" data-nav="${routeOf(node.id, from)}"><span>${esc(node.label)}</span><span><b>${esc(node.title)}</b><small>${pathInfo(node)} ${mark(node)}</small></span>${icon(9)}</button>`;
  }
  function roster(tasks) {
    return `<div class="system-cards">${tasks.map(projectCard).join("")}</div>`;
  }
  function view(selected) {
    if (selected === "domains/routes") {
      const seq = Array.from(network.paths.values());
      const sections = [...new Set(seq.map((p) => p.area))];
      return `<div class="route-groups">${sections
        .map(
          (title) =>
            `<section><h2>${title}</h2>${seq
              .filter((p) => p.area === title)
              .map((p) => pathCard(p))
              .join("")}</section>`,
        )
        .join("")}</div>`;
    }
    return `<p class="case-intro">先做一个判断，再换个条件试一次。</p>${roster([...network.projects.values()])}`;
  }
  function search(query) {
    const list = findRoutes(robot, query);
    return list.length
      ? `<section class="route-hits"><h2>任务与路径 <small>${list.length}</small></h2>${list.map((x) => (x.checks ? projectCard(x) : pathCard(x))).join("")}</section>`
      : "";
  }
  function recap() {
    const section = [
      ...network.projects.values(),
      ...network.paths.values(),
    ].filter((n) => scoreOf(n, record).count);
    if (!section.length) return "";
    const pending = section.filter((n) => {
      let s = scoreOf(n, record);
      return s.correct < s.total;
    });
    const ready = section.filter((n) => !pending.includes(n));
    const rel = (name, rows) =>
      rows.length
        ? `<details class="notes"><summary>${name} · ${rows.length} ${icon(14)}</summary>${rows.map((n) => (n.checks ? projectCard(n) : pathCard(n))).join("")}</details>`
        : "";
    return `<section class="course-record"><h2>任务与路径</h2>${rel("继续作答或重试", pending)}${rel("最近答对", ready)}</section>`;
  }
  function attachCheck(node) {
    const host = $(".route-quiz");
    const questions = questionsOf(node);
    let picks = answersOf(node, record);
    const status = () =>
      picks.filter((p, i) => p === questions[i].answer).length;
    function paint() {
      const open = picks.findIndex((n) => n < 0);
      const visible = open < 0 ? questions.length : open + 1;
      host.innerHTML = `${questions
        .slice(0, visible)
        .map((q, i) => {
          const chosen = picks[i],
            seen = chosen >= 0,
            ok = chosen === q.answer;
          if (seen) {
            return `<section class="evidence ${ok ? "correct" : "wrong-choice"}" data-step="${i}">
             <div role="status" class="check-status">${icon(ok ? 8 : 15)}${!i ? "第一问" : "换个条件"} · ${ok ? "回答正确" : "再看一处证据"}</div>
             <p class="check-question">${measure(q.question)}</p>
             ${ok ? "" : `<p class="chosen-wrong">你选了「${esc(q.options[chosen].label)}」<br>${measure(q.options[chosen].reason)}</p>`}
             <b>${measure(q.options[q.answer].label)}</b><p>${measure(q.options[q.answer].reason)}</p>
             <details class="notes"><summary>其他选项 ${icon(14)}</summary>${q.options.map((opt, j) => (j === q.answer || j === chosen ? "" : `<p><b>${esc(opt.label)}</b><br>${measure(opt.reason)}</p>`)).join("")}</details></section>`;
          }
          return `<section class="evidence" data-step="${i}"><div class="check-title">${i ? "换个条件" : node.checks ? "先做判断" : "换个例子"}${questions.length > 1 ? `<span>${i + 1} / ${questions.length}</span>` : ""}</div>
         <h2 tabindex="-1">${measure(q.question)}</h2>
         ${node.id === "S03" && i === 1 ? '<small class="scale-note">本例数值为同一关节的残差绝对值除以同一参考力矩，无量纲。</small>' : ""}
         <div class="route-options">${q.options.map((opt, j) => `<button data-respond="${j}"><span>${"ABC"[j]}</span><span>${measure(opt.label)}</span></button>`).join("")}</div></section>`;
        })
        .join("")}
     <p role="status" class="save-state"></p>${open < 0 ? `<div class="case-end"><span>答对 ${status()} / ${questions.length} 题</span><button class="text-link" data-restart>再试一次 ${icon(10)}</button></div>` : ""}`;
    }
    paint();
    host.onclick = (e) => {
      const opt = e.target.closest("[data-respond]"),
        retry = e.target.closest("[data-restart]");
      if (retry) {
        picks = questions.map(() => -1);
        paint();
        host.querySelector("h2").focus({ preventScroll: true });
        host.scrollIntoView({ block: "start" });
        return;
      }
      if (!opt) return;
      const i = +opt.closest("[data-step]").dataset.step;
      if (picks[i] >= 0) return;
      picks[i] = +opt.dataset.respond;
      const positions = host
        .querySelector(`[data-step="${i}"]`)
        .getBoundingClientRect().top;
      paint();
      write("checks", drillId(node), newAnswers(node, picks));
      const answer = host.querySelector(`[data-step="${i}"]`);
      const details = answer.querySelector(".check-status");
      details.tabIndex = -1;
      details.focus({ preventScroll: true });
      const y = answer.getBoundingClientRect().top;
      if (
        positions < 0 ||
        y + Math.min(answer.offsetHeight, 370) > innerHeight - 85
      )
        answer.scrollIntoView({ block: "start" });
    };
  }
  function project(node) {
    main.innerHTML = `<div class="row map-up">${backButton("domains", "综合任务")}<small>${esc(node.group)} · ${node.checks.length} 道判断</small></div>
   <article class="route-page">
     <div class="route-lead">${diagram(node.id)}<h1>${esc(node.title)}</h1></div>
     <p class="route-intent">${esc(node.scene)}</p>
     ${node.id === "S03" ? caseEvidence : ""}
     <div class="route-quiz panel"></div>
     <div class="related-heading row"><h2>沿着证据排查</h2><small>${node.stages.length} 条路径</small></div>
     <div class="steps">${node.stages
       .map((s, i) => {
         const path = network.paths.get(s.path);
         return `<button data-nav="${routeOf(path.id, node.id)}"><span>${i + 1}</span><span><b>${esc(path.title)}</b><span>${esc(s.why)}</span><small>${esc(path.label)} · ${pathInfo(path)} ${mark(path)}</small></span>${icon(9)}</button>`;
       })
       .join("")}</div>
     <section class="case-proof"><small>交付练习</small><h2>${esc(node.artifact)}</h2><p>${esc(node.verify)}</p></section>
     ${ai ? `<div class="related-heading"><h2>和 AI 一起验证</h2><div class="related-topics">${node.ai.map((id) => byId(ai, id)).join("")}</div></div>` : ""}
   </article>`;
    attachCheck(node);
  }
  function pathway(path, projectNode) {
    const projects = network.byPath.get(path.id) || [];
    const fromBook = history.state?.catalogFrom?.endsWith("/cases");
    const quiz = `<div class="route-quiz panel"></div>`;
    main.innerHTML = `<div class="row map-up">${projectNode ? backButton("domains/" + projectNode.id, "返回任务") : backButton("domains/routes", "学习路径")}<small>${esc(path.label)} · ${pathInfo(path)}</small></div>
    <article class="route-page">
    <h1>${esc(path.title)}</h1><p class="route-intent">${esc(path.output)}</p>
    ${fromBook ? quiz + `<h2 class="related-label">回看判断依据</h2>` : ""}
    <div class="steps">${path.ids
      .map((id, i) => {
        const hit = robot.parts.get(id).item,
          key = "robot:" + id,
          done = record.done[key];
        return `<button class="${done ? "checked" : ""}" data-station="${id}" data-nav="${routeOf(id, path.id + suffix(projectNode))}"><span>${done ? icon(8) : i + 1}</span><span><b>${esc(hit.term_zh)}</b><span>${esc(path.links[i])}</span></span>${icon(9)}</button>`;
      })
      .join("")}</div>
    ${fromBook ? "" : quiz}
    <h2 class="related-label">用在这些任务里</h2>${roster(projects)}
    </article>`;
    attachCheck(path);
  }
  function context() {
    const [, , id, root] = trail(location.hash);
    return { path: network.paths.get(id), project: network.projects.get(root) };
  }
  function open(focus) {
    const p = network.paths.get(focus),
      job = network.projects.get(focus);
    if (p) pathway(p, network.projects.get(trail(location.hash)[2]));
    else if (job) project(job);
    return !!(p || job);
  }
  function breadcrumb(hit) {
    const { path, project } = context();
    if (!path?.ids.includes(hit.id)) return "";
    return backButton("domains/" + path.id + suffix(project), "返回路径");
  }
  function stepBar(hit) {
    const { path, project } = context();
    const i = path?.ids.indexOf(hit.id) ?? -1;
    if (i < 0) return "";
    const next = path.ids[i + 1],
      prev = path.ids[i - 1];
    const step = (id, label, prop = "") =>
      `<button class="text-link" data-step-move data-nav="${id ? routeOf(id, path.id + suffix(project)) : "domains/" + path.id + suffix(project)}" ${prop}>${esc(label)}</button>`;
    return `<div class="path-position"><b>${esc(path.title)}</b><span>${i + 1} / ${path.ids.length}</span></div><div class="path-nav">${prev ? step(prev, "← 上一项") : "<span></span>"}${step(next, next ? robot.parts.get(next).item.term_zh + " →" : "回到路径做题 →")}</div>`;
  }
  function neighbors(hit) {
    const current = context().path;
    const own = (network.byTopic.get(hit.id) || []).filter(
      (a) => a.path !== current,
    );
    if (!own.length) return "";
    return `<h3 class="related-label">放回工程问题</h3>${own.map(({ path, index }) => `<button class="route-ref" data-nav="domains/${path.id}"><span>${esc(path.label)}</span><span><b>${esc(path.title)}</b><small>${esc(path.links[index])}</small></span>${icon(9)}</button>`).join("")}`;
  }
  function wordLink(w) {
    const rank = Array.from(robot?.parts?.values() || [])
      .filter(({ item }) => item.words?.includes(w.id))
      .sort(({ item: a }, { item: b }) => a.words.length - b.words.length);
    if (!rank.length) return "";
    const ids = rank.flatMap(({ item }) => network.byTopic.get(item.id) || []);
    const unique = Array.from(new Set(ids.map((h) => h.path))).slice(0, 2);
    return unique.length
      ? `<details class="notes signal-routes"><summary>放进工程任务 ${icon(14)}</summary>${unique.map((p) => pathCard(p)).join("")}</details>`
      : "";
  }

  function bookCounts(b) {
    return bookSections(b, network, robot);
  }
  function bookPane(b, key, base) {
    const data = bookCounts(b);
    if (!data.topics) return base;
    const tabs = [
      ["field", "现场题", b.ids.length],
      ["concepts", "知识点", data.topics],
      ["cases", "综合题", data.questions],
    ];
    const active = tabs.find((t) => t[0] === key)?.[0] || "field";
    const head = `<div class="course-tabs book-tabs" role="group" aria-label="${esc(b.title)}学习内容">${tabs.map(([id, name, n]) => `<button data-book-tab="${id}" aria-pressed="${active === id}">${name} <small>${n}</small></button>`).join("")}</div>`;
    if (active === "field") return head + base;
    if (active === "cases") {
      const results = [...data.paths, ...data.tasks].map((n) =>
        scoreOf(n, record),
      );
      const correct = results.reduce((n, r) => n + r.correct, 0);
      const row = (node, k) => {
        const multiple = !!node.checks;
        const mark = scoreOf(node, record);
        const status = mark.count
          ? mark.complete
            ? mark.correct === mark.total
              ? "已答对"
              : "待重试"
            : "继续"
          : "未练";
        return `<button class="case-link" data-nav="domains/${node.id}">
          <i class="chapter">${String(k + 1).padStart(2, "0")}</i><span><b>${esc(node.title)}</b><small>${multiple ? "整机任务 · 换条件再判断" : "路径练习 · 用新例子检验"} · ${mark.total} 题</small></span>
          <small class="${mark.correct === mark.total ? "active" : mark.complete ? "error" : ""}">${status}</small>${icon(9)}</button>`;
      };
      return (
        head +
        `<div class="row book-meta"><h2>从判断到任务</h2><span>已答对 ${correct} / ${data.questions}</span></div>
      <div class="challenge-list">${[...data.paths, ...data.tasks].map(row).join("")}</div>`
      );
    }
    const done = (items) =>
      items.filter((x) => record.done["robot:" + x.id]).length;
    const attempted = data.groups.reduce((n, g) => n + done(g.items), 0);
    return (
      head +
      `<div class="row book-meta"><h2>知识点讲解与自测</h2><span>已自测 ${attempted} / ${data.topics}</span></div>
   <div class="book-paths">${data.groups
     .map(
       (
         { path, items },
         i,
       ) => `<details class="chapter-group" ${i ? "" : "open"}><summary><b>${esc(path.title)}</b><small>${done(items)} / ${items.length}</small>${icon(14)}</summary>
       ${items.map((item) => `<button class="point-row" data-nav="domains/${item.id}/${path.id}"><span class="point-flag ${record.done["robot:" + item.id] ? "checked" : ""}">${record.done["robot:" + item.id] ? icon(8) : ""}</span><span><b>${esc(item.term_zh)}</b><small>${esc(item.reading?.question || item.front)}</small></span>${icon(9)}</button>`).join("")}
       <button class="text-link" data-nav="domains/${path.id}">查看完整路径 ${icon(9)}</button>
   </details>`,
     )
     .join("")}</div>`
    );
  }
  return {
    bookPane,
    bookCounts,
    tabs,
    view,
    search,
    recap,
    open,
    breadcrumb,
    stepBar,
    neighbors,
    wordLink,
  };
}
