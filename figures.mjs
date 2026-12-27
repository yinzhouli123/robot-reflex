import { drawing, link, joint } from "./plates.mjs";
import { esc } from "./lesson-ui.mjs";
const p = (d, c = "pen") => `<path d="${d}" class="${c}"/>`;
const dot = (x, y, r = 3, c = "paper") =>
  `<circle cx="${x}" cy="${y}" r="${r}" class="${c}"/>`;
const box = (x, y, w, h, c = "field", r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${c}"/>`;
const t = (x, y, s, c = "cap", a = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${a}" class="${c}">${esc(s)}</text>`;
const rep = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
const g = (x, y, s, angle = 0) =>
  `<g transform="translate(${x} ${y}) rotate(${angle})">${s}</g>`;
const arrow = (x, y, w, c = "pen") =>
  g(x, y, p(`M0 0h${w}m-4 -3.5 4 3.5-4 3.5`, c));
const tick = (x, y, c = "pen") => g(x, y, p("M-4 0l3 3 5-6", c));
function grid(id, h = 102, style = "dot", width = 346) {
  const shape =
    style === "dot"
      ? '<circle cx="1" cy="1" r=".64" fill="var(--trace)" opacity=".24"/>'
      : '<path class="gridline" d="M12 0H0V10"/>';
  return `<defs><pattern id="${id}" width="${style === "dot" ? 8 : 12}" height="${style === "dot" ? 8 : 10}" patternUnits="userSpaceOnUse">${shape}</pattern></defs><rect width="${width}" height="${h}" fill="url(#${id})"/>`;
}
function speed() {
  const path =
    grid("bend", 100, "dot", 114) +
    p(
      "M15 86V46A40 40 0 0 1 55 6H109 M31 86V46A24 24 0 0 1 55 22H109",
      "rule",
    ) +
    p("M23 86V46M55 14H109l-5-4m5 4-5 4", "bold") +
    p("M23 46A32 32 0 0 1 55 14", "spike") +
    p("M23 46H55V14M55 46L32.37 23.37", "guide") +
    dot(23, 86, 3.1) +
    dot(23, 46, 3, "hot") +
    dot(55, 14, 3, "hot") +
    dot(55, 46, 1.4, "ink") +
    p("M36 28l26 25h20", "leader") +
    t(82, 67, "弯道", "warmtext") +
    t(72, 93, "固定路径", "sub");
  const chart =
    p("M136 9v76h205m-4-3 4 3-4 3M133 13l3-4 3 4", "rule") +
    box(220, 6, 43, 79, "oxide") +
    p("M220 7v78M263 7v78", "guide") +
    t(144, 15, "路径速度", "sub", "start") +
    t(241, 18, "过弯", "warmtext") +
    p("M138 66H338", "ghost") +
    p("M138 30H171C188 30 198 66 220 66H263C282 66 293 30 312 30H338", "bold") +
    p("M220 66H263", "spike") +
    dot(220, 66, 3.2, "hot") +
    dot(263, 66, 3.2, "hot") +
    dot(171, 30, 2.7) +
    p("M171 34v8l-7 5", "fine") +
    t(140, 58, "减速", "inktext", "start") +
    t(308, 56, "提速", "inktext") +
    t(337, 100, "路径进度", "sub", "end");
  return path + chart;
}
function band() {
  const pts = [
    [5, 0.015],
    [42, 0.022],
    [74, 0.05],
    [112, 0.061],
    [150, 0.094],
    [187, 0.073],
    [226, 0.05],
    [266, 0.057],
    [306, 0.02],
    [340, 0.013],
  ];
  const y = (v) => +(100 - v * 880).toFixed(1);
  let chart = grid("scope", 96, "line");
  chart +=
    box(0, y(0.08), 346, 44) +
    p(`M0 ${y(0.08)}H346M0 ${y(0.03)}H346`, "guide") +
    t(1, 14, "起拖 0.08", "inktext", "start") +
    p("M163 73.6v6", "fine") +
    t(163, 92, "回锁 0.03", "inktext") +
    p("M" + pts.map(([x, v]) => x + " " + y(v)).join("L"), "bold") +
    pts
      .map(([x, v], i) =>
        dot(
          x,
          y(v),
          i === 4 || i === 8 ? 3.6 : 2.55,
          i === 4 || i === 8 ? "hot" : "paper",
        ),
      )
      .join("");
  for (const [x, desc, down] of [
    [74, "锁住", true],
    [226, "跟手", false],
  ]) {
    chart +=
      dot(x, 56, 5, "focus-dot") +
      p(down ? `M${x} 61V82` : `M${x} 51V22`, "leader") +
      t(x, down ? 97 : 14, "0.05 · " + desc, "warmtext");
  }
  return chart;
}
function collision() {
  // 100 viewBox units per cm. The front edge is at 4.4 cm.
  const x = 96,
    w = 200,
    b = x + 40;
  const ruler =
    p("M96 90H296", "rule") +
    rep(21, (i) => p(`M${96 + i * 10} 90v${i % 5 === 0 ? 6 : 3}`, "ticks")) +
    t(96, 110, "4", "numeral") +
    t(196, 110, "5", "numeral") +
    t(296, 110, "6", "numeral") +
    t(335, 110, "cm", "number-note");
  const barrier =
    box(b, 19, 20, 65, "oxide") +
    p("M136 19V84M156 19V84", "fine-hot") +
    rep(6, (i) => p(`M136 ${29 + 10 * i}l20 -10`, "fine-hot")) +
    p(
      "M136 15V8m20 7V8M136 11H156M136 11l4 -2m-4 2 4 2M156 11l-4 -2m4 2-4 2",
      "leader",
    ) +
    t(164, 15, "2 mm 挡板", "warmtext", "start");
  return (
    grid("measure", 85, "dot") +
    ruler +
    barrier +
    t(2, 36, "逐点查", "cap", "start") +
    p("M58 31h16", "rule") +
    p("M96 31H296", "ghost") +
    dot(x, 31, 5) +
    dot(x + w, 31, 5) +
    tick(320, 31, "bold") +
    t(2, 73, "整段查", "cap", "start") +
    p("M58 68h16", "rule") +
    p("M96 68H296", "bold") +
    p("M136 68H156", "spike") +
    dot(x, 68, 5) +
    dot(x + w, 68, 5) +
    dot(136, 68, 3.8, "hot") +
    p("M157 65l14-13h26", "leader") +
    t(201, 56, "相交", "warmtext", "start") +
    p("M316 64l8 8m0-8-8 8", "spike")
  );
}
function degrees() {
  function arm(add) {
    const shape =
      grid(add ? "level-cup" : "lean-cup", 87, "dot", 162) +
      p("M8 80h46l-5-6H13z", "joint") +
      rep(8, (i) => p(`M${13 + i * 5.5} 80l-3 4`, "fine")) +
      p("M31 66V11M18 67H148M64 18H148M103 4V81", "guide") +
      link(31, 66, 63, 21, 8) +
      link(63, 21, 103, 43, 6.7) +
      joint(31, 66, 10) +
      joint(63, 21, 8);
    const cup =
      p("M0 0H10", "bold") +
      p("M10 -13h29L35 13H14z", "paper") +
      p("M13 -3h23l-2 14H16z", "field") +
      p("M13 -3H36", "rule") +
      p("M39 -7h2c12 0 10 13-4 13", "pen") +
      p("M10 -13H39", "spike");
    return (
      shape +
      g(103, 43, cup, add ? 0 : 29) +
      (add
        ? joint(103, 43, 6.3) +
          p("M88 45a15 15 0 0 0 24 10m-1 5 1-5-5-1", "warmline") +
          p("M112 26h39", "guide")
        : box(99, 39, 8, 8, "joint", 1.5) + p("M111 29H150", "guide")) +
      t(
        80,
        102,
        add ? "腕部可独立转动" : "杯子跟着末杆转",
        add ? "inktext" : "sub",
      )
    );
  }
  return arm(false) + g(184, 0, arm(true)) + p("M173 10v70", "rule");
}

function context() {
  const log = (x, y) =>
    g(
      x,
      y,
      rep(4, (i) => p(`M0 ${i * 4}h${[19, 26, 15, 23][i]}`, "ticks")),
    );
  return (
    t(1, 15, "聊天记录", "sub", "start") +
    arrow(64, 11, 273, "rule") +
    box(2, 27, 99, 34, "oxide", 3) +
    p("M8 27H1v34h7M94 27h7v34h-7", "warmline") +
    t(51, 49, "只改仿真参数", "warmtext") +
    box(114, 27, 155, 34, "field", 3) +
    log(123, 38) +
    log(156, 38) +
    t(192, 49, "…", "inktext") +
    log(202, 38) +
    log(234, 38) +
    box(278, 27, 65, 34, "steel", 3) +
    t(310, 49, "新问题", "inktext") +
    p("M2 68v9h99v-9M51 77v5", "leader") +
    t(51, 98, "未带入", "warmtext") +
    p("M114 68v9h229v-9M229 77v5", "pen") +
    t(229, 98, "本轮输入", "inktext") +
    p("M108 21V85", "guide")
  );
}
function goal() {
  const row = (y, name, values) =>
    t(2, y + 4.5, name, "cap", "start") +
    p(`M67 ${y}H310`, "rule") +
    values
      .map((v, i) =>
        g(
          103 + 83 * i,
          y,
          box(-21, -13, 42, 26, "steel", 3) + t(0, 4.5, String(v), "numeral"),
        ),
      )
      .join("");
  return (
    t(1, 12, "位置 · mm", "sub", "start") +
    rep(3, (i) => t(103 + 83 * i, 12, "第 " + (i + 1) + " 帧", "sub")) +
    row(34, "断网写入", [10, 30, 20]) +
    row(91, "重启读回", [10, 30, 20]) +
    rep(3, (i) =>
      g(
        103 + 83 * i,
        62,
        p("M0 -14V15", "guide") +
          dot(0, 0, 8.2, "rim") +
          tick(0, 0, "warmline"),
      ),
    ) +
    p("M312 34h10a10 10 0 0 1 10 10v37a10 10 0 0 1-10 10h-9m5-4-5 4 5 4", "pen")
  );
}
function tdd() {
  function sample(x, stage, ok) {
    const color = ok ? "inktext" : "warmtext";
    return g(
      x,
      0,
      t(0, 14, stage, "cap") +
        box(-42, 26, 84, 42, ok ? "field" : "oxide", 3) +
        p("M-33 27h-9v40h9M33 27h9v40h-9", ok ? "rule" : "fine-hot") +
        t(0, 51, ok ? "拒绝 91°" : "接受 91°", color) +
        g(
          -29,
          88,
          dot(0, 0, 7.4, ok ? "flat" : "rim") +
            (ok
              ? tick(0, 0)
              : p("M-2.7 -2.7l5.4 5.4m0-5.4-5.4 5.4", "warmline")),
        ) +
        t(10, 92, ok ? "测试通过" : "测试失败", color),
    );
  }
  return (
    sample(45, "先写测试", false) +
    arrow(93, 47, 30, "pen") +
    sample(173, "补上校验", true) +
    arrow(221, 47, 30, "pen") +
    sample(301, "重构复测", true)
  );
}
const figures = {
  gmo: [drawing, 102],
  toppra: [speed, 105],
  hysteresis: [band, 102],
  "continuous-collision": [collision, 115],
  R001: [degrees, 108],
  "003": [context, 104],
  "031": [goal, 108],
  "043": [tdd, 102],
};
export function figure(c) {
  if (!Object.hasOwn(figures, c.id)) return "";
  const [draw, h] = figures[c.id];
  return `<figure class="sketch"><svg viewBox="0 0 346 ${h}" role="img" aria-label="${esc(c.alt)}">${draw()}</svg><figcaption>${esc(c.caption)}</figcaption></figure>`;
}
