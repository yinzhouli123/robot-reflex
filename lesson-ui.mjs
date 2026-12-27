export function esc(s) {
  return String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

// Only wrap measured quantities. Escaping individual slices keeps imported
// text literal, including any markup, quotation marks and ampersands.
export function measure(s) {
  if (!s) return "";
  const units =
    /(?:[−+]\s?)?\d+(?:\.\d+)?(?:\s?(?:N·m·s\/rad|N·s\/m|kg·m²|rad\/s²?|m\/s[²³]?|km\/h|N\/mm|N\/m|N·m|rad|ms|cm|mm|kg|km|°C|°|%|s|m|N)(?![A-Za-z]))/g;
  let tail = 0,
    out = "";
  for (const match of s.matchAll(units)) {
    out +=
      esc(s.slice(tail, match.index)) +
      `<span class="quantity">${esc(match[0])}</span>`;
    tail = match.index + match[0].length;
  }
  return out + esc(s.slice(tail));
}

export function plotFor(w) {
  const plot = w.field?.plot;
  if (!plot) return "";
  const { type, values, unit, high, low, points, target } = plot;
  const noise = type === "noise",
    bands = type === "bands" || noise;
  const limit = Math.max(...values, bands ? high : target);
  const y = (value) => +(124 - (value / limit) * 96).toFixed(2);
  const width = 268,
    left = 46;
  const x = (i) => +(left + (width * i) / (values.length - 1)).toFixed(2);
  const line = (value, css = "guide") =>
    `<line class="${css}" y1="${y(value)}" y2="${y(value)}" x1="40" x2="324"/><text x="32" y="${y(value) + 4}" text-anchor="end">${esc(value)}</text>`;
  const path = values.map((v, i) => x(i) + "," + y(v)).join(" ");
  const grids = values
    .map((_, i) => `<path class="gridline" d="M${x(i)} 18V124"/>`)
    .join("");
  const pins = bands
    ? points
        .map((idx, n) => {
          const X = x(idx),
            Y = y(values[idx]),
            cy = Y - (noise ? 16 : 23);
          if (noise)
            return `<g class="pin" transform="translate(${X} ${cy})"><circle class="focus-dot" cy="16" r="5"/><text class="peak" y="2" text-anchor="middle">${values[idx]}</text></g>`;
          return `<g class="pin" transform="translate(${X} ${cy})"><circle class="focus-dot" cy="23" r="5.3"/><path d="M0 9v9"/><circle r="10"/><text y="4" text-anchor="middle">${n + 1}</text></g>`;
        })
        .join("")
    : "";
  const trace = bands
    ? `
      <rect class="band" x="40" y="${y(high)}" width="284" height="${y(low) - y(high)}"/>
      ${line(high)}${line(low)}
      <polygon points="${x(0)},124 ${path} ${x(values.length - 1)},124" fill="url(#curve-ink)"/>
      <polyline class="curve" points="${path}"/>
      ${values.map((v, i) => `<circle class="dot" cx="${x(i)}" cy="${y(v)}" r="${points.includes(i) ? 0 : 2.8}"/>`).join("")}
      ${pins}`
    : `${line(target)}${values.map((v, i) => `<rect class="sample" x="${x(i) - 9}" width="18" y="${y(v)}" height="${124 - y(v)}" rx="4"/><text class="bar-value" x="${x(i)}" y="${y(v) - 6}" text-anchor="middle">${esc(v)}</text>`).join("")}`;
  const label = bands ? "关节速率" : "实测周期";
  const alt =
    `${label}按时间顺序为 ${values.join("、")} ${unit}。` +
    (bands
      ? noise
        ? `阴影内的抖动范围为 ${low} 到 ${high} ${unit}。`
        : `标记 1 在第 ${points[0] + 1} 次采样，标记 2 在第 ${points[1] + 1} 次采样。`
      : "");
  return `<figure class="trace${noise ? " noise" : ""}">${noise ? `<figcaption class="signalhead">关节速率 · ${esc(unit)}<i>抖动区间</i></figcaption>` : ""}<svg viewBox="0 0 340 149" role="img" aria-label="${esc(alt)}">
      <defs><linearGradient id="curve-ink" x1="0" y1="0" x2="0" y2="1"><stop class="ink" stop-opacity=".2"/><stop offset="1" class="ink" stop-opacity="0"/></linearGradient></defs>
      ${grids}
      <path class="baseline" d="M40 124H324"/>
      ${trace}
      <text x="9" y="14" class="unit">${esc(unit)}</text>
      <text x="305" y="141" text-anchor="end" class="time">${bands ? "时间" : "采样"}</text>
      <path class="axis-tip" d="M310 137h14l-4-4"/>
      </svg></figure>`;
}
