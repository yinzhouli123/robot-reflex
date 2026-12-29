import { explain } from "./reflex.mjs";
import { createRoutes } from "./routes-ui.mjs";
import { esc, measure } from "./lesson-ui.mjs";
import { searchCards, date } from "./core.mjs";
import {
  levelFor,
  searchMap,
  openRecords,
  priorityFor,
  keyFor,
  moduleKey,
  backFields,
  levels,
  countDone,
  prepareConcepts,
} from "./knowledge.mjs";
export function createMapUI({
  main,
  icon,
  go,
  entry,
  detail,
  word,
  words,
  getBooks,
  robot,
  ai,
  storage,
}) {
  const $ = (s) => main.querySelector(s);
  const { record, set, apply } = openRecords(storage);
  const plans = [robot, ai].filter(Boolean);
  const shortName = (plan) => (plan === ai ? "AI 辅助工程" : "机器人");
  const statusText = (p) => (p === "P0" ? "优先学" : "按需查");
  const backButton = (dest, txt) => {
    const prev = history.state?.catalogFrom;
    const inCourse =
      dest === "domains" ||
      dest === "domains/routes" ||
      dest === "domains/topics" ||
      dest === "explore" ||
      dest === "books" ||
      dest.includes("/") ||
      dest === "ai";
    const known =
      typeof prev === "string" &&
      /^(domains|ai|explore|books|book|map|records|library)(\/[a-zA-Z0-9_-]+)*$/.test(
        prev,
      );
    if (known && inCourse && prev !== dest) {
      const names = {
        map: "返回学习线", books: "全部场景", explore: "返回探索",
        records: "学习记录", domains: "知识分类", "domains/topics": "知识分类",
        "domains/tasks": "综合任务", "domains/routes": "学习路径",
        ai: "AI 辅助工程", library: "返回训练概念",
      };
      const title = names[prev] || (
        prev.startsWith("library/") ? "返回概念" :
        prev.startsWith("book/") ? "返回词本" :
        prev.startsWith("domains/L") ? "返回路径" :
        prev.startsWith("domains/S") ? "返回任务" : "返回上页"
      );
      return `<button data-nav="${prev}" class="book-back">${icon(17)}${title}</button>`;
    }
    return `<button data-nav="${dest}" class="book-back">${icon(17)}${esc(txt)}</button>`;
  };
  const warn = () => {
    const status = $(".save-state") || $(".map-message");
    if (status) status.textContent = "未能保存到本机，请检查浏览器存储空间。";
  };
  const write = (area, id, value) => {
    try {
      set(area, id, value);
      return true;
    } catch {
      warn();
      return false;
    }
  };
  const mapRoute = (plan, item) => `${plan.route}/${item.id}`;
  const link = (plan, item) =>
    `<button class="topic-link" data-nav="${mapRoute(plan, item)}">${esc(item.term_zh)}</button>`;
  const byId = (plan, id) =>
    plan.parts.has(id) ? link(plan, plan.parts.get(id).item) : "";
  const reference = (r) =>
    `<a class="reference" target="_blank" rel="noopener noreferrer" href="${esc(r.url)}">${esc(r.title)} ↗</a>`;
  const sheetFile = (plan) =>
    plan === ai
      ? "AI-Assisted-Engineering-Knowledge-Map.md"
      : "Robotics-Systems-Engineering-Knowledge-Map.md";
  const routes = createRoutes({
    robot,
    ai,
    record,
    main,
    icon,
    write,
    backButton,
    byId,
  });
  const hasReviews = (plan) =>
    [...plan.parts.keys()].some(
      (id) =>
        record.done[plan.id + ":" + id] ||
        Number.isInteger(record.ratings[plan.id + ":" + id]),
    ) ||
    (plan === robot &&
      Object.keys(record.checks || {}).some((k) => k.startsWith("robot:")));
  function gateways() {
    return `<div class="plan-links">${plans
      .map(
        (plan) => `<button class="plan-jump" data-nav="${plan.route}">
    <span>${icon(plan === ai ? 23 : 13)}${shortName(plan)}</span>${icon(9)}
    <small>${plan === robot ? "从机械结构到具身智能" : "从理解模型到交付代码"}</small></button>`,
      )
      .join("")}</div>`;
  }
  function recordLinks() {
    return `<div class="record-maps">${plans.map((plan) => `<button data-nav="${plan.route}${hasReviews(plan) ? "/review" : ""}"><b>${shortName(plan)}</b><span>已自测 ${countDone(plan, record)} / ${plan.parts.size}</span>${icon(9)}</button>`).join("")}</div>`;
  }
  function topicResult(plan, item, displayId = false) {
    const key = keyFor(plan, item);
    const rated = levelFor(record, key);
    const english = item.display_en || item.term_en;
    const showEn =
      plan === ai &&
      !item.term_zh.toLowerCase().includes(english.toLowerCase());
    return `<button class="map-topic" data-code="${esc(item.id)}" data-nav="${mapRoute(plan, item)}">
     <span class="topic-code" aria-hidden="true">${record.done[key] ? icon(8) : ""}</span>
     <span><b>${esc(item.term_zh)} ${showEn ? `<span lang="en">${esc(english)}</span>` : ""}</b><span class="topic-question">${esc(item.reading?.question || item.front)}</span></span>
     ${displayId ? `<small>${plan === ai ? "AI" : "机器人"}</small>` : rated !== "未评估" ? `<small class="done-label">${record.ratings[key] === 5 ? "能总结复用" : esc(rated.slice(3))}</small>` : record.done[key] ? `<small class="done-label">已自测</small>` : ""}${icon(9)}</button>`;
  }
  function search(term, featuredId) {
    const hits = plans.flatMap((p) =>
      searchMap(p, term)
        .filter(({ item }) => item.id !== featuredId)
        .map(({ item }) => ({ item, p })),
    );
    return (
      routes.search(term) +
      (hits.length
        ? `<section class="found-prompts"><h2>知识清单 <small>${hits.length} 项</small></h2>${hits.map(({ item, p }) => topicResult(p, item, true)).join("")}</section>`
        : "")
    );
  }
  function pathPicker(plan) {
    return `<details class="notes paths"><summary>从实际问题开始 ${icon(14)}</summary>
   ${plan.paths.map((path) => `<section><h3>${esc(path.title)}</h3><div class="related-topics">${path.ids.map((id, i) => `${i === 0 ? "" : path.either?.[1] === id ? "<small>或</small>" : ""}${byId(plan, id)}`).join("")}</div></section>`).join("")}</details>`;
  }
  function appendix(plan) {
    const extras = plan.crosswalk
      ? `<details class="notes crosswalk"><summary>Roadmap 对照 ${icon(14)}</summary>
    <p>01 为 AI 辅助开发，03 为 CI/CD 与容器。图中的编号与模块编号独立。</p>
    ${plan.crosswalk.map(([title, detail]) => `<p><b>${esc(title)}</b><br>${esc(detail)}</p>`).join("")}</details>`
      : "";
    return `<div class="map-foot">${extras}
   <details class="notes"><summary>资料与离线清单 ${icon(14)}</summary>
   <a class="reference" href="${sheetFile(plan)}" download>下载 Markdown 清单 ↓</a>
   ${plan === ai ? '<a class="reference" href="ai-031.json" download>下载持续目标自测模板 ↓</a>' : ""}
   ${plan.resources.map((r) => `<div>${reference(r)} ${r.ids ? `<small>${r.ids.join(" · ")}</small>` : ""}</div>`).join("")}
   </details></div>`;
  }

  function reviewPage(plan) {
    const checked = [...plan.parts.values()]
      .map(({ item }) => item)
      .filter(
        (item) =>
          record.done[keyFor(plan, item)] ||
          levelFor(record, keyFor(plan, item)) !== "未评估",
      );
    const groups = ["未评估", ...levels.map((v, i) => `L${i} ${v}`)];
    main.innerHTML = `<div class="row map-up">${backButton("records", "学习记录")}<button class="text-link" data-nav="${plan.route}">全部概念 ${icon(9)}</button></div>
    <div class="row map-heading"><h1>${shortName(plan)}自测</h1><span>已自测 ${countDone(plan, record)} / ${plan.parts.size}</span></div>
    ${plan === robot ? routes.recap() : ""}<p class="map-message">以下按自评等级分组，日练成绩单独记录。</p>
    ${groups
      .map((level) => {
        const rows = checked.filter(
          (it) => levelFor(record, keyFor(plan, it)) === level,
        );
        return rows.length
          ? `<section class="review-level"><h2>${esc(level.replace(/^L\d /, ""))} <small>${rows.length} 项</small></h2>
         ${rows.map((it) => topicResult(plan, it)).join("")}</section>`
          : "";
      })
      .join("")}
    ${checked.length ? "" : `<p class="no-result">暂时没有单项自评。</p>`}`;
  }
  // Search temporarily replaces the module list. Keep its disclosures with
  // the history entry even when there are no category nodes to inspect.
  let openAreas = new Set();
  function captureAreas() {
    for (const el of main.querySelectorAll(".robot-area")) {
      if (el.open) openAreas.add(el.dataset.area);
      else openAreas.delete(el.dataset.area);
    }
    return [...openAreas];
  }
  function index(plan, mode) {
    const isRobot = plan === robot && !!robot.projects;
    // #domains/topics remains a valid bookmark for the category view.
    const showModules = !isRobot || !["routes", "tasks"].includes(mode);
    const selected = showModules ? "domains" : "domains/" + mode;
    const sample = plan === ai && plan.parts.get("031")?.item;
    const categories = history.state?.catalogView || history.state?.categories;
    openAreas = new Set(categories?.areas);
    const unlocked = plan.modules.flatMap((m) => m.ids || []);
    const missing =
      plan === robot ? words.filter((w) => !unlocked.includes(w.id)) : [];
    main.innerHTML = `<section class="map-home">
    <div class="row map-up">${backButton("explore", "探索")}${hasReviews(plan) ? `<button data-map-count class="text-link" data-nav="${plan.route}/review">已自测 ${countDone(plan, record)} / ${plan.parts.size}${icon(9)}</button>` : `<small data-map-count>已自测 0 / ${plan.parts.size}</small>`}</div>
    <div class="row map-heading"><h1>${esc(plan.title)}</h1>
    ${isRobot && showModules ? `<select class="area-filter" aria-label="按模块优先级筛选">
      <option value="全部">全部模块</option><option value="P0">优先学</option><option value="P1">按需查</option>
    </select>` : ""}</div>
    <label class="search">${icon(19)}<input type="search" aria-label="搜索清单" placeholder="${plan === ai ? "搜概念、缩写或问题" : "搜任务、路径、知识点或缩写"}" autocomplete="off"></label>
    ${isRobot ? routes.tabs(selected) : ""}<div class="map-options">
    ${sample && showModules ? `<button class="featured-topic" data-nav="${mapRoute(plan, sample)}"><span>持续目标 · Goal</span><b>${esc(sample.reading?.question || sample.front)}</b>${icon(9)}</button>` : ""}
    ${showModules ? (isRobot ? "" : pathPicker(plan)) : routes.view(selected)}</div>
    ${isRobot ? "" : `<div class="tier-filters" role="group" aria-label="按优先级筛选">${["全部", "P0", "P1"].map((p, i) => `<button data-tier="${p}" aria-pressed="${!i}">${i ? statusText(p) : p}</button>`).join("")}</div>`}
    <div class="domain-groups"></div>
    ${showModules && missing.length ? `<details class="notes"><summary>尚未归类的概念 · ${missing.length}${icon(14)}</summary>${missing.map((w) => entry(w)).join("")}</details>` : ""}
    ${appendix(plan)}</section>`;
    const filter = $(".area-filter");
    let tier = filter && categories?.tier ? categories.tier : "全部";
    if (filter) filter.value = tier;
    const input = $(".map-home input"),
      list = $(".domain-groups");
    function paint() {
      if (filter) captureAreas();
      const query = input.value.trim();
      $(".map-options").hidden = !!query;
      if (isRobot) {
        $(".course-tabs").hidden = !!query;
        if (!query && !showModules) {
          list.innerHTML = "";
          return;
        }
      }
      const modules = plan.modules.filter(
        (m) => tier === "全部" || priorityFor(plan, m, record) === tier,
      );
      if (query) {
        const nodes = searchMap(plan, query).filter((hit) =>
          modules.includes(hit.mod),
        );
        const associated =
          plan === robot
            ? searchCards(words, query).filter((w) =>
                modules.some((m) => m.ids?.includes(w.id)),
              )
            : [];
        const cases = isRobot && tier === "全部" ? routes.search(query) : "";
        list.innerHTML = `<div>${cases}${nodes.map(({ item }) => topicResult(plan, item)).join("")}${associated.length ? `<h2 class="related-label">关联概念</h2>${associated.map((w) => entry(w)).join("")}` : ""}${cases || nodes.length || associated.length ? "" : '<p class="no-result">没有匹配的条目，试试切换到「全部」。</p>'}</div>`;
        return;
      }
      const areas = [...new Set(modules.map((m) => m.area || ""))];
      list.innerHTML = areas.map((area) => {
        const group = modules.filter((m) => (m.area || "") === area);
        const grid = `<div class="domain-grid ${plan === ai ? "ai-modules" : ""}">${group
          .map((m) => `<button class="domain-item" data-nav="${plan.route}/${m.id}">
            <span class="row"><b>${isRobot ? "" : `<em>${m.id}</em>`}${esc(m.title)}</b>${icon(9)}</span>
            ${m.question ? `<span>${esc(m.question)}</span>` : ""}
            <small>${statusText(priorityFor(plan, m, record))} · ${countDone(plan, record, m.items)} / ${m.items.length} 项</small>
          </button>`)
          .join("")}</div>`;
        if (!isRobot) return `<section class="area">${grid}</section>`;
        const hint = tier === "全部" && group[0].areaHint
          ? group[0].areaHint
          : group.map((m) => m.title).join("、");
        return `<details class="robot-area" data-area="${esc(area)}" ${openAreas.has(area) ? "open" : ""}>
          <summary><span><b>${esc(area)}</b><small>${esc(hint)}</small></span>${icon(14)}</summary>
          ${grid}</details>`;
      }).join("") || `<p class="no-result">这个优先级还没有模块，选择「全部模块」查看完整目录。</p>`;
    }
    paint();
    if (filter)
      filter.onchange = () => {
        tier = filter.value;
        paint();
      };
    input.oninput = paint;
    const tiers = $(".tier-filters");
    if (!tiers) return;
    tiers.onclick = (e) => {
      const b = e.target.closest("[data-tier]");
      if (!b) return;
      tier = b.dataset.tier;
      main
        .querySelectorAll("[data-tier]")
        .forEach((el) => el.setAttribute("aria-pressed", String(el === b)));
      paint();
    };
  }
  function moduleView(plan, mod) {
    const saved = priorityFor(plan, mod, record);
    const links = [
      ...new Set([
        ...(mod.ids || []),
        ...mod.items.flatMap((i) => i.words || []),
      ]),
    ]
      .map(word)
      .filter(Boolean);
    const books = getBooks().filter(
      (b) => b.ids.filter((id) => mod.ids?.includes(id)).length >= 2,
    );
    main.innerHTML = `<div class="row map-up">${backButton(plan.route, mod.area || plan.title)}
    <select class="module-priority" aria-label="本模块优先级">${["P0", "P1"].map((p) => `<option value="${p}" ${p === saved ? "selected" : ""}>${statusText(p)}</option>`).join("")}</select></div>
    <div class="row map-heading"><h1>${esc(mod.title)}</h1><span>已自测 ${countDone(plan, record, mod.items)} / ${mod.items.length}</span></div>
    <div class="map-message" role="status"></div>
    <div class="topic-list">${mod.items.map((item) => topicResult(plan, item)).join("")}</div>
    ${links.length ? `<div class="row related-heading"><h2>关联概念</h2><div class="domain-related">${books.map((b) => `<button class="secondary small" data-nav="book/${b.id}">练${esc(b.title)} ${icon(9)}</button>`).join("")}</div></div>${links.map((w) => entry(w)).join("")}` : ""}
    ${mod.next ? `<p class="roadmap">继续探索　${esc(mod.next)}</p>` : ""}`;
    $(".module-priority").onchange = (e) => {
      const p = e.target.value;
      if (write("priority", moduleKey(plan, mod), p))
        $(".map-message").textContent = "已在本机保存优先级，全部概念仍保留。";
      else e.target.value = priorityFor(plan, mod, record);
    };
  }

  function itemView(plan, { item, mod }) {
    const key = keyFor(plan, item);
    const pilot = key === "ai:031";
    const reading = explain(item.id);
    const fromPath = plan === robot ? routes.breadcrumb(item) : "";
    const previous = record.answers[key] || "";
    const own = record.done[key];
    const readFirst = plan === ai && !!reading;
    const openPractice = previous || own;
    const title =
      plan === ai
        ? `${esc(item.term_en)} <small>${esc(item.term_zh)}</small>`
        : `${esc(item.term_zh)} <small lang="en">${esc(item.term_en)}</small>`;
    main.innerHTML = `<div class="row map-up">${fromPath || backButton(`${plan.route}/${mod.id}`, mod.title)}<small>${statusText(priorityFor(plan, mod, record))}</small></div>
   <article class="topic-panel panel" data-topic="${esc(key)}">
    ${reading ? reading + `<details class="topic-practice read-more" ${openPractice ? "open" : ""}><summary>试着自己判断</summary>` : `<h1>${title}</h1>`}
    ${item.scenario ? `<p class="topic-scene">${esc(item.scenario)}</p>` : `<p class="self-test">${esc(item.practice || item.front)}</p>`}
    ${
      pilot
        ? `<div class="reply-box">
     <textarea id="reply" rows="4" aria-label="我的回答" placeholder="用一句话写下你的 Goal…">${esc(previous)}</textarea>
     <small>回答仅保存在此浏览器，不会自动评分。</small>
    </div>`
        : ""
    }
    ${readFirst && !pilot ? "" : `<div class="topic-actions"><button id="show-back" class="primary" ${pilot && !previous ? "disabled" : ""}>${pilot ? "保存我的回答" : reading ? "看判断依据" : "想好了，查看背面"}${icon(9)}</button></div>`}
    <div class="save-state" role="status"></div>
    <section class="topic-back" hidden></section>${reading ? "</details>" : ""}
   ${fromPath ? routes.stepBar(item) : ""}</article>`;
    const reply = $("#reply"),
      btn = $("#show-back"),
      panel = $(".topic-back"),
      state = $(".save-state");
    if (reply)
      reply.oninput = () => {
        btn.disabled = !reply.value.trim();
        state.textContent = "";
        if (!panel.hidden) {
          btn.innerHTML = "保存修改" + icon(9);
          btn.parentElement.hidden = reply.value.trim() === record.answers[key];
        }
      };
    const reveal = () => {
      const back = { ...item.back, ...record.supplements[key] };
      const fields = Object.entries(backFields).filter(([k]) => back[k]);
      const localWords = (item.words || []).map(word).filter(Boolean);
      const references = plan.resources.filter((r) => r.ids?.includes(item.id));
      const status = record.done[key];
      const renderLines = (rows) =>
        `<div class="back-lines">${rows.map(([k, title]) => `<section><h3>${title}</h3><p>${measure(back[k])}</p></section>`).join("")}</div>`;
      const insight = fields.filter(([k]) => ["judgment", "why"].includes(k)),
        more = fields.filter((f) => !insight.includes(f));
      panel.innerHTML = `<div class="self-buttons">
      <label><input type="checkbox" id="self-check" ${status ? "checked" : ""}>已自测</label>
      <label>自评<select aria-label="自评等级" id="self-level">
       <option value="">未评估</option>${levels.map((name, i) => `<option value="${i}" ${record.ratings[key] === i ? "selected" : ""}>${i === 5 ? "能总结复用" : esc(name)}</option>`).join("")}</select></label>
     </div>
     ${
       fields.length
         ? plan === robot
           ? renderLines(insight) +
             `<details class="notes evidence-more"><summary>怎么验证，哪里容易误判？ ${icon(14)}</summary>${renderLines(more)}</details>`
           : renderLines(fields)
         : ""
     }
     ${item.id === "R007" ? `<a href="lab.html" class="reference">拖动杯子验证可达范围 ↗</a>` : ""}
     ${item.id === "R018" ? `<a href="toppra.html" class="reference">试试同一条滑轨的两种走法 ↗</a>` : ""}
     ${plan === robot ? routes.neighbors(item) : ""}
     ${item.related?.length ? `<h3>关联问题</h3><div class="related-topics">${item.related.map((id) => byId(plan, id)).join("")}</div>` : ""}
     ${localWords.length ? `<h3 class="related-label">关联概念</h3>${localWords.map((w) => entry(w)).join("")}` : ""}
     ${references.length ? `<details class="notes"><summary>深入阅读 · ${references.length} ${icon(14)}</summary><div class="map-foot">${references.map(reference).join("")}</div></details>` : ""}
     ${pilot ? `<details class="notes pilot-tools"><summary>管理本地回答 ${icon(14)}</summary><p>可从「全部概念」导入个人补充。个人回答和自评不会写进示例。</p><a class="reference" href="ai-031.json" download>下载空白示例 ↓</a><button id="erase-answer" class="text-link">清除本条回答</button></details>` : ""}`;
      panel.hidden = false;
      $("#self-check").onchange = (e) => {
        if (!write("done", key, e.target.checked ? date() : undefined))
          e.target.checked = !e.target.checked;
      };
      $("#self-level").onchange = (e) => {
        const v = e.target.value;
        if (!write("ratings", key, v === "" ? undefined : Number(v)))
          e.target.value = record.ratings[key] ?? "";
      };
      if (pilot)
        $("#erase-answer").onclick = () => {
          if (!confirm("仅清除这条本地回答？自测记录和等级会保留。")) return;
          if (write("answers", key, undefined)) itemView(plan, { item, mod });
        };
    };
    if (readFirst && !pilot) return reveal();
    btn.onclick = () => {
      if (reply) {
        const text = reply.value.trim();
        if (!text || !write("answers", key, text)) return;
        state.textContent = "回答已保存在本机";
        btn.parentElement.hidden = true;
        btn.disabled = true;
        if (!write("done", key, date())) return;
      } else {
        btn.parentElement.hidden = true;
      }
      reveal();
      if (panel.getBoundingClientRect().top > innerHeight - 225)
        panel.scrollIntoView({ block: "start" });
    };
    if (previous || (!pilot && own)) {
      btn.parentElement.hidden = true;
      reveal();
    }
  }
  function show(plan, focus) {
    if (!plan) {
      main.innerHTML = `${backButton("explore", "探索")}<p class="no-result">暂时无法读取清单，请重新加载。</p>`;
      return;
    }
    if (focus === "review") return reviewPage(plan);
    if (plan === robot && routes.open(focus)) return;
    const hit = plan.parts.get(focus);
    if (hit) return itemView(plan, hit);
    const group =
      focus && plan.modules.find((m) => m.id === focus || m.number === focus);
    return group ? moduleView(plan, group) : index(plan, focus);
  }
  function preview(input, result) {
    const { changes, known } = prepareConcepts(input, ai, record);
    const n = Object.keys(changes).length;
    result.innerHTML = `<h3>共学卡 · 已匹配 ${known.length} 项</h3>
    ${known
      .map(
        (key) =>
          `<p>${esc(key)} · ${esc(ai.parts.get(key.slice(3)).item.term_zh)}</p>${Object.entries(
            changes[key] || {},
          )
            .map(
              ([field, text]) =>
                `<p><b>${esc(backFields[field])}</b>　${esc(text)}</p>`,
            )
            .join("")}`,
      )
      .join("")}
    <p>${n ? `将更新 ${n} 张卡的本地背面。` : "目录已包含这些选题，无需重复添加。"}自测问题、个人回答和成绩保持不变。</p>
    <button class="primary" id="confirm">${n ? "确认更新" : "查看原卡"}</button>`;
    $("#confirm").onclick = () => {
      try {
        if (n) apply(changes);
        go("ai/" + known[0].slice(3));
      } catch {
        result.textContent = "未能保存到本机，请检查浏览器存储空间。";
      }
    };
  }

  // Keep search and disclosure state on the history entry that owns it.
  // No free-text answer or score is copied into the URL or browser history.
  function visit(target, source, route) {
    const here = location.hash.slice(1);
    if (source?.matches(".course-tabs [aria-current]")) return true;
    if (here === target || !source) return false;
    const from = history.state?.catalogFrom;
    if (
      (source.matches(".book-back,.back,[data-step-move],.read-case") ||
        here.startsWith("field/") ||
        here.startsWith("reverse/")) &&
      from === target
    ) {
      history.back();
      return true;
    }
    if (
      source.closest(".course-tabs") &&
      ["domains", "domains/routes", "domains/tasks"].includes(target)
    ) {
      const filter = $(".area-filter");
      const categories = filter
        ? { areas: captureAreas(), tier: filter.value }
        : history.state?.categories;
      history.replaceState({ catalogFrom: from, categories }, "", "#" + target);
      route();
      return true;
    }
    if (source.hasAttribute("data-illustration")) {
      // Turning an illustration keeps the original search or catalogue one Back away.
      history.replaceState({ catalogFrom: from }, "", "#" + target);
      route();
      return true;
    }
    if (
      !/^(ai|domains)(\/|$)/.test(target) &&
      !(
        source.matches(
          ".read-case,.read-start,.read-jump,.read-practice button",
        ) && /^(library|field|reverse)\//.test(target)
      ) &&
      !(["explore", "books", "library"].includes(here) && source.matches(".entry .practice-links button")) &&
      !(source.closest(".field-guide") || (target === "books" && here === "explore")) &&
      !(target.startsWith("book/") && ["explore", "books"].includes(here))
    )
      return false;
    if (
      source.hasAttribute("data-step-move") &&
      target.startsWith("domains/R")
    ) {
      history.replaceState({ catalogFrom: from }, "", "#" + target);
      route();
      return true;
    }
    if (
      ["ai", "domains", "explore", "books", "book", "library"].includes(
        here.split("/")[0],
      )
    ) {
      const left = {
        y: scrollY,
        width: innerWidth,
        query: $(".search input")?.value || "",
        tier: $(".area-filter")?.value || $("[data-tier][aria-pressed=true]")?.dataset.tier,
        areas: $(".area-filter") ? captureAreas() : [],
        open: Array.from(
          main.querySelectorAll(
            ".topic-back details,.map-foot details,.map-options details,.chapter-group,.read-evidence,.read-more,.reader-panel .notes,.search-results .entry",
          ),
          (d) => d.open,
        ),
        entries: Array.from(
          main.querySelectorAll(".list .entry[open],.search-results .entry[open]"),
          (el) => ({
            id: el.dataset.id,
            folds: Array.from(el.querySelectorAll("details"), (d) => d.open),
          }),
        ),
        revealed: !!$(".topic-back:not([hidden])"),
        focus: target,
        offset: source.getBoundingClientRect().top,
      };
      history.replaceState({ ...history.state, catalogView: left }, "");
    }
    history.pushState({ catalogFrom: here }, "", "#" + target);
    route();
    return true;
  }
  function restoreView() {
    const left = history.state?.catalogView;
    if (!left) return;
    if (left.tier && !$(".area-filter"))
      Array.from(main.querySelectorAll("[data-tier]"))
        .find((b) => b.dataset.tier === left.tier)
        ?.click();
    const input = $(".search input");
    if (input && left.query) {
      input.value = left.query;
      input.dispatchEvent(new Event("input"));
    }
    if (left.revealed && $(".topic-back[hidden]") && !$("#reply"))
      $("#show-back")?.click();
    main
      .querySelectorAll(
        ".topic-back details,.map-foot details,.map-options details,.chapter-group,.read-evidence,.read-more,.reader-panel .notes,.search-results .entry",
      )
      .forEach((d, i) => {
        if (i < left.open.length) d.open = left.open[i];
      });
    // Cards normally render on toggle. Restore their content before pinning scroll.
    for (const saved of left.entries || []) {
      const el = Array.from(main.querySelectorAll(".entry")).find(
        (node) => node.dataset.id === saved.id,
      );
      if (!el || !word(saved.id)) continue;
      if (!el.querySelector(".detail"))
        el.insertAdjacentHTML("beforeend", detail(word(saved.id)));
      el.open = true;
      el.querySelectorAll("details").forEach((d, i) => (d.open = !!saved.folds[i]));
    }
    const pin = Array.from(main.querySelectorAll("[data-nav]")).find(
      (el) => el.dataset.nav === left.focus && el.getClientRects().length,
    );
    if (pin) {
      scrollBy(
        0,
        pin.getBoundingClientRect().top -
          (innerWidth === left.width ? left.offset : innerHeight / 4),
      );
      pin.focus({ preventScroll: true });
    } else scrollTo(0, left.y || 0);
  }
  return {
    backButton,
    gateways,
    recordLinks,
    search,
    show,
    preview,
    visit,
    restoreView,
    wordLink: routes.wordLink,
    bookPane: routes.bookPane,
    bookCounts: routes.bookCounts,
  };
}
