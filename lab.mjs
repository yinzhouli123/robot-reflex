import { angles, positions } from "./reach.mjs";

const $ = (id) => document.getElementById(id);
const links = [
  [30, 20],
  [26, 22],
];
const DEG = 180 / Math.PI;
const pos = ([x, y]) => [40 + x * 5, 184 + y * 5];
const place = (id, x, y, angle = 0, scale = 1) =>
  $(id).setAttribute(
    "transform",
    `translate(${x} ${y}) rotate(${angle}) scale(${scale})`,
  );
const choices = [...document.querySelectorAll("[data-value]")];
let round = 0,
  chosen = null,
  revealed = false,
  distance = 5;
let a, b, animation;
const home = { theta: -0.92, phi: 1.6 };

function configure() {
  cancelAnimationFrame(animation);
  [a, b] = links[round];
  distance = 5;
  chosen = null;
  revealed = false;
  $("choose").hidden = false;
  $("answer").hidden = true;
  $("slider").hidden = true;
  $("learn").open = false;
  $("confirm").disabled = true;
  $("count").textContent = `${round + 1} / ${links.length}`;
  $("phase").textContent = round ? "换个条件" : "动手实验";
  $("size-a").textContent = a + " cm";
  $("size-b").textContent = b + " cm";
  $("question").innerHTML = round
    ? "两段臂都换了，<br>还能碰到 <em>5 cm</em> 处的杯心吗？"
    : "杯子离底座只有 <em>5 cm</em>，<br>机械臂够得到杯心吗？";
  $("rules").textContent = round
    ? "杯子放回原位。长臂改为 26 cm，短臂改为 22 cm。"
    : "两个关节都能在平面内自由转动，忽略厚度。";
  $("long").setAttribute("transform", `scale(${a / 30},1)`);
  $("short").setAttribute("transform", `scale(${b / 20},.82)`);
  $("orbit").setAttribute(
    "d",
    `M40 ${184 - a * 5}a${a * 5} ${a * 5} 0 0 1 ${a * 5} ${a * 5}`,
  );
  $("trail").setAttribute("d", "");
  $("scene").classList.remove("movable");
  $("scene").setAttribute(
    "aria-label",
    `长臂 ${a} 厘米，短臂 ${b} 厘米。杯心在底座转轴右侧 5 厘米。`,
  );
  $("cue").style.display = "";
  for (const button of choices) button.setAttribute("aria-pressed", "false");
  drawTarget(5);
  drawPose(home, false);
}

function drawPose({ theta, phi }, contact) {
  const pose = positions(a, b, theta, phi);
  const [x, y] = pos(pose.joint);
  const [u, v] = pos(pose.tip);
  place("shoulder", 40, 184, theta * DEG);
  place("elbow", x, y, (theta + phi) * DEG);
  place("joint", x, y, 0, 0.82);
  place("wristTip", u, v, (theta + phi) * DEG, 0.82);
  place("hand", u, v);
  place("contact", u, v);
  $("contact").style.display = contact ? "" : "none";
  $("gap-line").setAttribute(
    "d",
    revealed && !contact ? `M${u} ${v}L${40 + 5 * distance} 184` : "",
  );
  return [u, v];
}

function drawTarget(d) {
  distance = d;
  const cx = 40 + 5 * d;
  place("cup", cx, 184);
  $("distance-line").setAttribute(
    "d",
    `M40 201v15m${d * 5}-15v15M40 211H${cx}`,
  );
  $("distance-text").textContent = d + " cm";
  $("distance-text").setAttribute("x", (40 + cx) / 2);
  $("offset").value = String(d);
  $("offset").setAttribute("aria-valuetext", `${d} 厘米`);
  $("down").disabled = d === 0;
  $("up").disabled = d === 55;
}
function explore(d, animate = false) {
  if (!revealed) return;
  cancelAnimationFrame(animation);
  drawTarget(Math.min(55, Math.max(0, Math.round(d))));
  const goal = angles(a, b, distance);
  const report = goal.can
    ? distance === goal.near
      ? "刚好够到最近点"
      : distance === goal.far
        ? "刚好完全伸直"
        : "够得到"
    : `${distance < goal.near ? "太近" : "太远"}，差 ${goal.miss} cm`;
  $("report").textContent = report;
  $("report").classList.toggle("miss", !goal.can);
  $("scene").setAttribute(
    "aria-label",
    `杯心离转轴 ${distance} 厘米，${report}。`,
  );
  $("trail").setAttribute("d", "");
  if (!animate || matchMedia("(prefers-reduced-motion: reduce)").matches) {
    drawPose(goal, goal.can);
    return;
  }
  const start = performance.now();
  let trace = "";
  function tick(t) {
    const step = Math.max(0, Math.min(1, (t - start) / 670));
    const ease = step * step * (3 - 2 * step);
    const point = drawPose(
      {
        theta: home.theta + (goal.theta - home.theta) * ease,
        phi: home.phi + (goal.phi - home.phi) * ease,
      },
      step === 1 && goal.can,
    );
    trace += (trace ? "L" : "M") + point.map((v) => v.toFixed(2)).join(" ");
    $("trail").setAttribute("d", trace);
    if (step < 1) animation = requestAnimationFrame(tick);
  }
  animation = requestAnimationFrame(tick);
}
for (const button of choices)
  button.onclick = () => {
    chosen = button.dataset.value === "yes";
    for (const b of choices)
      b.setAttribute("aria-pressed", String(b === button));
    $("confirm").disabled = false;
  };
$("choose").onsubmit = (e) => {
  e.preventDefault();
  if (chosen === null || revealed) return;
  const { can, near, far } = angles(a, b, 5);
  revealed = true;
  $("choose").hidden = true;
  $("slider").hidden = false;
  $("answer").hidden = false;
  $("cue").style.display = "none";
  $("scene").classList.add("movable");
  $("question").innerHTML = round
    ? "总长更短，<em>反而够得到。</em>"
    : "杯子太近，<em>也会够不到。</em>";
  $("phase").textContent = chosen === can ? "预测正确" : "看看实际结果";
  $("rules").textContent =
    `杯心原本在 5 cm 处。${round ? "试着移到最远还能碰到的位置。" : "拖动杯子，找到最近还能碰到的位置。"}`;
  $("outcome").innerHTML =
    `<b>${a} − ${b} = ${near} cm</b>。${round ? "两段臂的长度更接近，折回后离底座更近。" : "两段臂完全折回时，末端到转轴仍有这段距离。"}`;
  $("learn").querySelector("summary").textContent = "怎样判断其他位置？";
  $("why").textContent =
    `最近看两段的长度差，最远看长度和。这组能碰到 ${near} 到 ${far} cm 之间的任意一点，包括两端。`;
  $("transfer").innerHTML = round
    ? "重新试一次 ↻"
    : '换一组杆长 <span aria-hidden="true">→</span>';
  $("question").focus({ preventScroll: true });
  explore(5, true);
};
$("offset").oninput = (e) => explore(e.target.valueAsNumber);
$("down").onclick = () => explore(distance - 1);
$("up").onclick = () => explore(distance + 1);
function drag(e) {
  const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    $("scene").getScreenCTM().inverse(),
  );
  explore((point.x - 40) / 5);
}
$("scene").addEventListener("pointerdown", (e) => {
  if (!revealed || !e.isPrimary || e.button !== 0) return;
  $("scene").setPointerCapture(e.pointerId);
  drag(e);
});
$("scene").addEventListener("pointermove", (e) => {
  if ($("scene").hasPointerCapture(e.pointerId)) drag(e);
});
$("transfer").onclick = () => {
  round = (round + 1) % links.length;
  configure();
  scrollTo(0, 0);
  $("question").focus({ preventScroll: true });
};
configure();
if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
  navigator.serviceWorker
    .register("./sw.js", { scope: "./", updateViaCache: "none" })
    .catch(() => {});
}
