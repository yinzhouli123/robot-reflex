// All coordinates are in the handbook's original 346 × 102 drawing area.
const path = (d, c = "pen", rest = "") =>
  `<path d="${d}" class="${c}" ${rest}/>`;
const circle = (x, y, r, c = "paper") =>
  `<circle cx="${x}" cy="${y}" r="${r}" class="${c}"/>`;
const rect = (x, y, w, h, c, r = 0) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" class="${c}"/>`;
const label = (x, y, s, cl = "", align = "middle") =>
  `<text x="${x}" y="${y}" text-anchor="${align}" class="${cl}">${s}</text>`;
const repeat = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join("");
function joint(x, y, r) {
  return (
    circle(x, y, r, "joint") +
    circle(x, y, r * 0.68, "paper") +
    circle(x, y, r * 0.34, "hub") +
    repeat(4, (i) =>
      circle(
        x + Math.cos(((i + 0.5) * Math.PI) / 2) * r * 0.83,
        y + Math.sin(((i + 0.5) * Math.PI) / 2) * r * 0.83,
        0.67,
        "ink",
      ),
    )
  );
}
function link(x, y, endX, endY, r) {
  const a = (Math.atan2(endY - y, endX - x) * 180) / Math.PI,
    l = Math.hypot(endY - y, endX - x);
  return `<g transform="translate(${x} ${y}) rotate(${a})">
 ${path(`M0 -${r} L${l} -${r * 0.72}V${r * 0.72}L0 ${r}Z`, "joint")}
 ${path(`M0 -${r * 0.6}L${l} -${r * 0.34}V${r * 0.2}L0 ${r * 0.45}Z`, "clear")}
 ${path(`M${r + 3} -2H${l - r - 3}M${l - r - 12} 1H${l - r - 3}`, "fine")}
 </g>`;
}
export function drawing() {
  const drawingGrid = `<defs><pattern id="points" width="8" height="8" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".64" fill="var(--trace)" opacity=".29"/></pattern></defs>
 <rect width="346" height="102" fill="url(#points)"/>`;
  const stand =
    path("M7 90h61m-54-1 3-5h42l3 5z", "paper") +
    path("M21 84l5-14h23l5 14z", "joint") +
    path("M27 81h20", "fine") +
    repeat(10, (i) => path(`M${14 + i * 5.3} 90l-4 5`, "fine"));
  const arm =
    path("M37 71V7M5 70H103M36 70L75 22l44 8", "guide") +
    path("M78 74A40 40 0 0 0 59 36M58 42l1-6 6 1", "warmline") +
    path("M66 76A29 29 0 0 0 54 47", "fine") +
    path("M83 75l6 3h16", "leader") +
    path("M14 19H37M25 8v23", "fine") +
    path("M51 18A26 26 0 0 0 18 38M14 33l4 5 5-3", "warmline") +
    stand +
    link(37, 71, 25, 26, 9) +
    link(25, 26, 86, 16, 8.6) +
    link(86, 16, 106, 38, 6.8) +
    path("M103 42l8-8 5 5-8 8z", "paper") +
    path("M111 45l5 5 8-2m-8-9 6 4 1 5", "pen") +
    joint(37, 71, 12) +
    joint(25, 26, 10.4) +
    joint(86, 16, 7.8) +
    joint(106, 38, 5) +
    path("M25 20v12m-6-6h12", "fine") +
    label(97, 90, "关节角", "sub");
  const graph =
    path("M150 10v79h187m-4-3 4 3-4 3M147 14l3-4 3 4", "rule") +
    repeat(4, (i) => path(`M${172 + 35 * i} 14v74`, "guide")) +
    path(
      "M153 77C173 75 176 66 192 63S215 60 228 45 248 12 263 15 276 22 284 21L293 21",
      "bold",
    ) +
    path(
      "M153 77C173 75 176 66 192 63S215 59 228 54 246 45 263 46 277 53 284 53H293",
      "predict",
    ) +
    path("M263 12v74", "guide") +
    path("M263 15V46m-3-30h6m-6 30h6", "warmline") +
    circle(263, 15, 2.8, "hot") +
    circle(263, 46, 2.8, "hot") +
    path("M263 31h-23l-8-8", "leader") +
    label(230, 22, "偏差", "warmtext", "end") +
    label(299, 25, "推算", "inktext", "start") +
    label(299, 57, "预测", "inktext", "start") +
    label(331, 82, "时间", "sub", "end") +
    label(159, 16, "动量", "sub", "start");
  return drawingGrid + arm + graph;
}

export { joint, link };
