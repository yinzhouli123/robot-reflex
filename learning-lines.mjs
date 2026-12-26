import { date, lines } from "./core.mjs";
import { esc } from "./lesson-ui.mjs";
import { branchPlan, lineStatus } from "./progress.mjs";

const statusName = {
  new: "未学习",
  seen: "已接触",
  mastered: "已掌握",
  due: "待复习",
};
const storedKey = "reflex.atlas.v1";
const compact = matchMedia("(max-width: 720px)");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
export function fromLines() {
  const [mode, id, origin] = location.hash.slice(1).split("/");
  return (
    mode === "branch" ||
    (mode === "field" && !id) ||
    (["field", "reverse"].includes(mode) && origin === "map")
  );
}
export function createLines({
  main,
  words,
  word,
  branchName,
  inBranch,
  state,
  nameOf,
  icon,
  detail,
  noteView,
}) {
  let current,
    dispose,
    saved = {};
  try {
    saved = JSON.parse(localStorage.getItem(storedKey) || "{}") || {};
  } catch {}
  const $ = (s) => main.querySelector(s);
  function navigate(target, route, source) {
    if (target === "map" && fromLines() && history.state?.returnToLines) {
      history.back();
      return true;
    }
    if (
      fromLines() &&
      history.state?.returnToLines &&
      /^(?:field|reverse)\/[\w-]+\/map$/.test(target)
    ) {
      history.replaceState(history.state, "", "#" + target);
      route();
      return true;
    }
    if (location.hash === "#map" && current) {
      current.capture(target, source);
      if (/^(field|branch|reverse)(\/|$)/.test(target)) {
        history.pushState({ returnToLines: true }, "", "#" + target);
        route();
        return true;
      }
    }
    return false;
  }
  function leave() {
    dispose?.abort();
    dispose = undefined;
    current = undefined;
  }
  function show() {
    leave();
    dispose = new AbortController();
    const opt = { signal: dispose.signal };
    const day = date(),
      status = (w) => lineStatus(w, state, day),
      mastered = (items) =>
        items.filter((w) => status(w) === "mastered").length;
    const groups = lines
      .map((line) => {
        const cards = words.filter((w) => w.line === line);
        const branches = [...new Set(cards.map(branchName))].map((name) => ({
          name,
          items: cards.filter((w) => branchName(w) === name),
        }));
        return { line, cards, branches };
      })
      .filter((g) => g.cards.length);
    const branches = groups.flatMap((g) => g.branches);
    const snap = history.state?.atlas;
    const base = snap || saved;
    let filter = groups.some((g) => g.line === base.filter) ? base.filter : "";
    let last = word(base.last)?.id;
    let opened;
    const node = (id) => (word(id) ? $(`[data-view="${id}"]`) : null);
    const markFor = (id) => node(id)?.closest(".branch");
    const expanded = () => $(".map-detail");
    const btnFor = (id) =>
      node(id)?.closest(".branch")?.querySelector(".practice");
    const lastQuiz = () =>
      last ? branchPlan(inBranch(word(last)), state, day) : null;
    function keep() {
      saved = { filter, last };
      try {
        localStorage.setItem(storedKey, JSON.stringify(saved));
      } catch {}
    }
    let focusId = base.focusId,
      trigger = base.trigger;
    function anchor() {
      if (trigger === "branch") return btnFor(focusId) || markFor(focusId);
      if (trigger === "field" || trigger === "reverse")
        return $(`.map-detail [data-nav^="${trigger}/"]`);
      return opened ? node(opened) : markFor(focusId);
    }
    function capture(target = "", source = null) {
      if (location.hash !== "#map" || opt.signal.aborted) return;
      if (target) {
        const [mode, id] = target.split("/");
        if (word(id) && ["field", "reverse", "branch"].includes(mode)) {
          last = focusId = id;
          trigger = mode;
          keep();
        }
        if (source?.matches("[data-resume]")) trigger = "resume";
      }
      const el = trigger === "resume" ? $("[data-resume]") : anchor();
      const notes = Array.from(
        main.querySelectorAll(".map-detail details"),
        (el) => el.open,
      );
      const pos = {
        filter,
        opened,
        last,
        focusId,
        trigger,
        notes,
        legend: !!$(".atlas-key")?.open,
        y: scrollY,
        offset: el?.getBoundingClientRect().top,
        width: innerWidth,
      };
      history.replaceState({ ...history.state, atlas: pos }, "");
    }
    function dot(type) {
      return `<span class="concept-dot" aria-hidden="true" data-mark="${type}">${type === "mastered" ? icon(8) : type === "due" ? "!" : ""}</span>`;
    }
    function renderNode(w) {
      const k = status(w),
        paused = state.paused[w.id];
      return `<button data-view="${w.id}" class="${k === "mastered" ? "lit" : ""}" data-status="${k}" aria-expanded="${opened === w.id}" aria-label="${esc(nameOf(w))}，${statusName[k]}${paused ? "，已移出" : ""}" title="${statusName[k]}${paused ? " · 已移出自动训练" : ""}">${dot(k)}${esc(nameOf(w))}${paused ? '<small class="excluded">已移出</small>' : ""}</button>`;
    }
    function trainingButton({ items, name }) {
      const plan = branchPlan(items, state, day);
      if (!plan.ids.length)
        return items.some((w) => w.field)
          ? '<small class="excluded">本组已移出</small>'
          : "";
      const text = plan.resume
        ? plan.remaining
          ? `继续 ${plan.remaining} 题`
          : "查看反馈"
        : `练 ${plan.remaining} 题`;
      return `<button class="practice" aria-label="${esc(name)}，${text}" data-nav="branch/${plan.ids[0]}">${text} ${icon(9)}</button>`;
    }
    function intro() {
      const w = word(last);
      const items = w ? inBranch(w) : [],
        plan = lastQuiz();
      const resume = plan?.ids.length;
      const jump = resume ? `data-nav="branch/${plan.ids[0]}"` : "";
      const info = w
        ? `<span>${esc(w.line)} / ${esc(branchName(w))}</span><b>已掌握 ${mastered(items)} / ${items.length}</b>`
        : "";
      $(".atlas-resume").innerHTML = w
        ? `<button class="line-jump" data-locate="${w.id}"><small>继续上次学习</small>${info}</button><button class="line-continue" data-resume ${jump || `data-locate="${w.id}"`}>${resume ? (plan.remaining ? "继续练习" : "查看反馈") : "查看概念"} ${icon(9)}</button>`
        : "";
    }
    main.innerHTML = `<button class="book-back" data-nav="records">${icon(17)}学习记录</button>
    <div class="row collection-head line-title"><div><h1>学习线</h1><p>${branches.length} 个分支 · 已点亮 <span data-lit>${mastered(words)}</span> / ${words.length}</p></div><div class="line-mix"></div></div>
    <div class="atlas-resume"></div>
    <div class="filters" role="group" aria-label="按知识线筛选">${["全部", ...groups.map((g) => g.line)].map((line, i) => `<button data-filter="${i}" aria-label="${line}"><span class="wide-label">${line}</span><span class="phone-label">${line.replace("与", "")}</span></button>`).join("")}</div>
    <details class="atlas-key" ${snap?.legend ? "open" : ""}><summary>${Object.entries(
      statusName,
    )
      .map(([k, v]) => `<span>${dot(k)}${v}</span>`)
      .join("")}<b>点亮规则 ${icon(14)}</b></summary>
    <p>现场题和反向类比最近一次都答对，就点亮为「已掌握」。只提供一种题型的卡按现有题型判断。答错或复习到期会标记为「待复习」。</p><p>「已移出」只暂停日练、混练和分支抽题。掌握情况按答题记录计算，仍可点开单个概念练习。</p></details>
    <div class="atlas"></div>`;
    const atlas = $(".atlas");
    function updateMixed() {
      $(".line-mix").innerHTML = words.some(
        (w) => w.field && !state.paused[w.id],
      )
        ? `<button class="primary small" data-nav="field">现场混练 ${icon(9)}</button>`
        : "";
    }
    function paint() {
      main
        .querySelectorAll("[data-filter]")
        .forEach((b) =>
          b.setAttribute(
            "aria-pressed",
            String((groups[+b.dataset.filter - 1]?.line || "") === filter),
          ),
        );
      atlas.innerHTML = groups
        .filter((g) => !filter || g.line === filter)
        .map(({ line, cards, branches }) => {
          const done = cards.filter((w) => status(w) === "mastered");
          return `<section class="track"><div class="row"><h2>${line}</h2><span>${done.length} / ${cards.length}</span></div><progress aria-label="${line}" value="${done.length}" max="${cards.length}"></progress>
      ${
        done.length > cards.length / 2
          ? `<p class="writing">已点亮过半，试着用一个场景串起${done
              .slice(0, 3)
              .map((w) => esc(nameOf(w)))
              .join("、")}，写成一篇博客。</p>`
          : ""
      }
      <div class="branches">${branches
        .map(
          (
            b,
          ) => `<div class="branch" data-branch="${b.items[0].id}"><div class="row"><div class="line-name"><h3>${esc(b.name)}</h3><small>已掌握 ${mastered(b.items)} / ${b.items.length}</small></div><div class="branch-action">${trainingButton(b)}</div></div>
       <div class="nodes">${b.items.map(renderNode).join("")}</div></div>`,
        )
        .join("")}</div></section>`;
        })
        .join("");
    }
    function sync(id) {
      const w = word(id),
        b = node(id);
      if (!w || !b) return;
      const section = b.closest(".branch");
      const branch = branches.find((v) => v.items.includes(w));
      b.outerHTML = renderNode(w);
      section.querySelector(".branch-action").innerHTML =
        trainingButton(branch);
      intro();
      updateMixed();
    }
    function place(panel) {
      const holder = markFor(opened);
      if (!holder || !panel) return;
      const cells = Array.from(
        holder.parentElement.querySelectorAll(":scope > .branch"),
      );
      const index = cells.indexOf(holder);
      const end =
        (!compact.matches && index % 2 === 0 && cells[index + 1]) || holder;
      if (end.nextElementSibling !== panel) end.after(panel);
    }
    function highlight(id) {
      const cell = markFor(id);
      if (!cell) return;
      cell.classList.add("recent-branch");
      setTimeout(() => cell.classList.remove("recent-branch"), 1450);
    }
    function close(focus = true) {
      const btn = node(opened),
        panel = expanded();
      if (btn) btn.setAttribute("aria-expanded", "false");
      opened = undefined;
      if (focus && btn) {
        trigger = "node";
        focusId = btn.dataset.view;
        btn.focus({ preventScroll: true });
        if (btn.getBoundingClientRect().top < 0)
          btn.scrollIntoView({ block: "center" });
      }
      const remove = () => {
        panel?.remove();
        capture();
      };
      if (focus && panel && !reduced.matches) {
        panel.classList.add("closing");
        panel.animate(
          [{ opacity: 1 }, { opacity: 0, transform: "translateY(-3px)" }],
          { duration: 110 },
        ).onfinish = remove;
      } else remove();
    }
    function reveal(id, restoring = false) {
      const w = word(id);
      if (!w || !node(id)) return;
      const old = node(id).getBoundingClientRect().top;
      if (expanded()) close(false);
      opened = id;
      if (!restoring) {
        last = focusId = id;
        trigger = "node";
        noteView(w);
        keep();
        sync(id);
      }
      const btn = node(id);
      btn.setAttribute("aria-expanded", "true");
      const panel = document.createElement("section");
      panel.className = "map-detail";
      panel.setAttribute("aria-label", nameOf(w) + " · " + branchName(w));
      panel.innerHTML = `<button class="close" data-close aria-label="收起概念">${icon(15)}</button>${detail(w)}`;
      place(panel);
      if (restoring) {
        panel.querySelectorAll("details").forEach((d, i) => {
          d.open = !!snap.notes?.[i];
        });
        return;
      }
      if (!reduced.matches)
        panel.animate(
          [
            { opacity: 0, transform: "translateY(-4px)" },
            { opacity: 1, transform: "none" },
          ],
          { duration: 150, easing: "ease-out" },
        );
      btn.focus({ preventScroll: true });
      const bottom =
        innerHeight -
        (getComputedStyle(document.querySelector("nav")).position === "fixed"
          ? 86
          : 12);
      const y = btn.getBoundingClientRect().top;
      if (y < 12 || y > bottom || Math.abs(old - y) > 80)
        scrollBy(0, y - Math.min(Math.max(old, 20), bottom / 3));
      const room =
        panel.getBoundingClientRect().top +
        Math.min(250, panel.offsetHeight) -
        bottom;
      if (room > 0)
        scrollBy(
          0,
          Math.min(room, Math.max(0, btn.getBoundingClientRect().top - 15)),
        );
      capture();
    }
    intro();
    updateMixed();
    paint();
    if (snap && node(snap.opened)) reveal(snap.opened, true);
    if (snap) {
      const pin = trigger === "resume" ? $("[data-resume]") : anchor();
      const moved = pin && Number.isFinite(snap.offset);
      const y = moved
        ? scrollY +
          pin.getBoundingClientRect().top -
          (snap.width === innerWidth
            ? snap.offset
            : Math.min(120, innerHeight / 4))
        : snap.y;
      scrollTo(0, Math.max(0, y || 0));
      if (pin?.matches("button")) pin.focus({ preventScroll: true });
      if (focusId) highlight(focusId);
    }
    current = { capture, sync };
    capture();
    // A long, fast scroll must not exhaust Safari’s History API rate limit.
    let frame = 0;
    addEventListener(
      "scroll",
      () => {
        if (!frame)
          frame = setTimeout(() => {
            frame = 0;
            if (
              current?.capture === capture &&
              location.hash === "#map" &&
              Math.abs((history.state?.atlas?.y || 0) - scrollY) > 1
            )
              capture();
          }, 450);
      },
      { ...opt, passive: true },
    );
    addEventListener("pagehide", () => capture(), opt);
    // The native toggle event is queued after rendering. Capture the attribute
    // change in this microtask even if the next action reloads the page.
    const details = new MutationObserver(() => capture());
    details.observe(main, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    opt.signal.addEventListener(
      "abort",
      () => {
        details.disconnect();
        clearTimeout(frame);
      },
      { once: true },
    );
    compact.addEventListener(
      "change",
      () => {
        if (!opened) return;
        const panel = expanded(),
          at = panel.getBoundingClientRect().top;
        place(panel);
        if (at < innerHeight && at + panel.offsetHeight > 0)
          scrollBy(0, panel.getBoundingClientRect().top - at);
        capture();
      },
      opt,
    );
    document.addEventListener(
      "keydown",
      (e) => {
        if (e.key === "Escape" && opened && !e.isComposing) {
          e.preventDefault();
          close();
        }
      },
      opt,
    );
    $(".filters").onclick = (e) => {
      const b = e.target.closest("[data-filter]");
      if (!b) return;
      filter = groups[+b.dataset.filter - 1]?.line || "";
      opened = focusId = trigger = undefined;
      paint();
      keep();
      capture();
    };
    $(".atlas-resume").onclick = (e) => {
      const b = e.target.closest("[data-locate]");
      if (!b) return;
      const id = b.dataset.locate;
      if (!node(id)) {
        filter = word(id).line;
        opened = undefined;
        paint();
      }
      if (opened !== id) reveal(id);
      markFor(id).scrollIntoView({ block: "start" });
      highlight(id);
      capture();
    };
    atlas.onclick = (e) => {
      const btn = e.target.closest("[data-view],[data-close]");
      if (!btn) return;
      if (!btn.dataset.view || opened === btn.dataset.view) close();
      else reveal(btn.dataset.view);
    };
  }
  return { show, leave, navigate, refresh: (id) => current?.sync(id) };
}
