// Draws graphs as SVG text. Shared by the server (question diagrams) and the browser (graph and infographic builders).
// Keep this file plain JavaScript.

export const GRAPH_NAMES = {
  bar: "Bar graph", double: "Multiple-bar (double-bar) graph", stacked: "Stacked-bar graph", circle: "Circle graph",
  line: "Broken-line graph", histogram: "Histogram", scatter: "Scatter plot", pictograph: "Pictograph",
};
const COLORS = ["#2f6fdb", "#d9822b", "#1f8a5b", "#8a6be0", "#c25a8c", "#3aa6b9", "#b4374a", "#7a8b2f"];
const INK = "#1f2a44", SOFT = "#6b7a99", GRID = "#e3e8f2";

function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function fmt(n) {
  const r = Math.round(n * 100) / 100;
  return (r < 0 ? "\u2212" : "") + String(Math.abs(r));
}

/** A tidy axis step for a maximum value. */
export function niceStep(max) {
  const raw = max / 6;
  const p = 10 ** Math.floor(Math.log10(raw || 1));
  for (const m of [1, 2, 2.5, 5, 10]) if (raw <= m * p) return m * p;
  return 10 * p;
}

/**
 * type: one of GRAPH_NAMES keys. data: { categories, series: [{ name, values }], points: [[x,y]], unit }.
 * o: { title, xLabel, yLabel, step, source, yMin (start of the axis), width, height, uneven (array of tick values) }
 */
export function drawGraph(type, data, o = {}) {
  const W = o.width ?? 600, H = o.height ?? 360;
  const head = `<text x="${W / 2}" y="22" font-size="16" font-weight="bold" text-anchor="middle" fill="${INK}">${esc(o.title || "")}</text>`;
  const foot = o.source ? `<text x="${W - 8}" y="${H - 6}" font-size="11" text-anchor="end" fill="${SOFT}">Source: ${esc(o.source)}</text>` : "";
  let body = "";
  if (type === "circle") body = circle(data, W, H);
  else if (type === "scatter") body = scatter(data, o, W, H);
  else body = axes(type, data, o, W, H);
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" style="max-width:${W}px" xmlns="http://www.w3.org/2000/svg" font-family="system-ui, sans-serif" role="img" aria-label="${esc(GRAPH_NAMES[type] ?? "graph")}${o.title ? ": " + esc(o.title) : ""}">${head}${body}${foot}</svg>`;
}

function axes(type, data, o, W, H) {
  const L = 64, R = 18, T = 40, B = 70;
  const cats = data.categories ?? [];
  const series = data.series ?? [];
  const totals = cats.map((_, i) => series.reduce((a, s) => a + (s.values[i] ?? 0), 0));
  const dataMax = type === "stacked" ? Math.max(...totals) : Math.max(...series.flatMap((s) => s.values), 0);
  const yMin = o.yMin ?? 0;
  let step = o.step && o.step > 0 ? o.step : niceStep(dataMax - yMin);
  let top = Math.max(yMin + step, Math.ceil(dataMax / step) * step);
  if ((top - yMin) / step > 40) { step = niceStep(dataMax - yMin); top = Math.ceil(dataMax / step) * step; }
  const ticks = o.uneven ?? Array.from({ length: Math.round((top - yMin) / step) + 1 }, (_, i) => yMin + i * step);
  const plotH = H - T - B, plotW = W - L - R;
  // with uneven ticks each tick is equally spaced on screen (that is what makes such graphs misleading)
  const y = o.uneven
    ? (v) => { let i = ticks.findIndex((t) => t >= v); if (i <= 0) return H - B; const a = ticks[i - 1], b = ticks[i]; return H - B - ((i - 1 + (v - a) / (b - a)) / (ticks.length - 1)) * plotH; }
    : (v) => H - B - ((v - yMin) / (top - yMin)) * plotH;
  let s = "";
  for (const t of ticks) {
    s += `<line x1="${L}" y1="${y(t)}" x2="${W - R}" y2="${y(t)}" stroke="${GRID}"/>`;
    s += `<text x="${L - 6}" y="${y(t) + 4}" font-size="11" text-anchor="end" fill="${SOFT}">${fmt(t)}</text>`;
  }
  s += `<line x1="${L}" y1="${T - 4}" x2="${L}" y2="${H - B}" stroke="${INK}" stroke-width="1.5"/><line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${INK}" stroke-width="1.5"/>`;
  if (yMin !== 0 && !o.uneven) s += `<path d="M${L - 6},${H - B - 8} l12,-5 M${L - 6},${H - B - 2} l12,-5" stroke="${INK}"/>`;
  const n = cats.length || 1;
  const band = plotW / n;
  cats.forEach((c, i) => {
    const cx = L + band * i + band / 2;
    const label = String(c);
    s += `<text x="${cx}" y="${H - B + 16}" font-size="11" text-anchor="middle" fill="${INK}">${esc(label.length > 14 ? label.slice(0, 13) + "…" : label)}</text>`;
  });
  if (type === "line") {
    series.forEach((se, k) => {
      const pts = se.values.map((v, i) => [L + band * i + band / 2, y(v)]);
      s += `<polyline points="${pts.map((p) => p.join(",")).join(" ")}" fill="none" stroke="${COLORS[k]}" stroke-width="2.5"/>`;
      s += pts.map((p) => `<circle cx="${p[0]}" cy="${p[1]}" r="4" fill="${COLORS[k]}"/>`).join("");
    });
  } else if (type === "pictograph") {
    const per = o.step && o.step > 0 ? o.step : niceStep(dataMax) / 2 || 1;
    cats.forEach((_, i) => {
      const v = series[0]?.values[i] ?? 0;
      const icons = v / per;
      for (let j = 0; j < Math.ceil(icons); j++) {
        const frac = Math.min(1, icons - j);
        s += `<rect x="${L + band * i + band / 2 - 10}" y="${H - B - 22 - j * 22}" width="${20 * frac}" height="18" rx="4" fill="${COLORS[0]}"/>`;
      }
    });
    s += `<text x="${W - R}" y="${T - 8}" font-size="11" text-anchor="end" fill="${SOFT}">Each ▬ = ${fmt(per)}</text>`;
  } else if (type === "histogram") {
    // bars touch, because the intervals are continuous
    cats.forEach((_, i) => {
      const v = series[0]?.values[i] ?? 0;
      s += `<rect x="${L + band * i}" y="${y(Math.max(v, yMin))}" width="${band}" height="${Math.max(0, y(yMin) - y(Math.max(v, yMin)))}" fill="${COLORS[0]}" stroke="#fff" stroke-width="1.5"/>`;
    });
  } else {
    const groups = type === "double" ? series.length : 1;
    cats.forEach((_, i) => {
      let base = yMin;
      series.forEach((se, k) => {
        const v = se.values[i] ?? 0;
        if (type === "stacked") {
          s += `<rect x="${L + band * i + band * 0.2}" y="${y(base + v)}" width="${band * 0.6}" height="${Math.max(0, y(base) - y(base + v))}" fill="${COLORS[k]}"/>`;
          base += v;
        } else if (type === "double" || k === 0) {
          const w = (band * 0.7) / groups;
          const x0 = L + band * i + band * 0.15 + (type === "double" ? k * w : 0);
          s += `<rect x="${x0}" y="${y(Math.max(v, yMin))}" width="${w - 2}" height="${Math.max(0, y(yMin) - y(Math.max(v, yMin)))}" fill="${COLORS[k]}"/>`;
        }
      });
    });
  }
  if (series.length > 1) {
    s += series.map((se, k) => `<rect x="${L + k * 130}" y="${H - 30}" width="12" height="12" fill="${COLORS[k]}"/><text x="${L + k * 130 + 16}" y="${H - 20}" font-size="12" fill="${INK}">${esc(se.name)}</text>`).join("");
  }
  if (o.xLabel) s += `<text x="${L + plotW / 2}" y="${H - B + 36}" font-size="13" text-anchor="middle" fill="${INK}">${esc(o.xLabel)}</text>`;
  if (o.yLabel) s += `<text x="16" y="${T + plotH / 2}" font-size="13" text-anchor="middle" fill="${INK}" transform="rotate(-90 16 ${T + plotH / 2})">${esc(o.yLabel)}</text>`;
  return s;
}

function circle(data, W, H) {
  const vals = data.series?.[0]?.values ?? [];
  const total = vals.reduce((a, b) => a + b, 0) || 1;
  const cx = W * 0.36, cy = H / 2 + 10, r = Math.min(W, H) * 0.32;
  let a = -Math.PI / 2, s = "";
  vals.forEach((v, i) => {
    const b = a + (v / total) * Math.PI * 2;
    const large = b - a > Math.PI ? 1 : 0;
    if (v / total > 0.9999) s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${COLORS[i % 8]}"/>`;
    else s += `<path d="M${cx},${cy} L${cx + r * Math.cos(a)},${cy + r * Math.sin(a)} A${r},${r} 0 ${large} 1 ${cx + r * Math.cos(b)},${cy + r * Math.sin(b)} Z" fill="${COLORS[i % 8]}" stroke="#fff" stroke-width="1.5"/>`;
    const mid = (a + b) / 2;
    if (v / total >= 0.06) s += `<text x="${cx + r * 0.62 * Math.cos(mid)}" y="${cy + r * 0.62 * Math.sin(mid) + 4}" font-size="12" font-weight="bold" text-anchor="middle" fill="#fff">${Math.round((v / total) * 100)}%</text>`;
    a = b;
  });
  (data.categories ?? []).forEach((c, i) => {
    s += `<rect x="${W * 0.7}" y="${60 + i * 24}" width="14" height="14" fill="${COLORS[i % 8]}"/><text x="${W * 0.7 + 20}" y="${72 + i * 24}" font-size="13" fill="${INK}">${esc(c)}</text>`;
  });
  return s;
}

function scatter(data, o, W, H) {
  const L = 64, R = 18, T = 40, B = 60;
  const pts = data.points ?? [];
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const xMin = Math.min(...xs, data.xMin ?? Infinity), xMax = Math.max(...xs);
  const ystep = o.step && o.step > 0 ? o.step : niceStep(Math.max(...ys));
  const yTop = Math.ceil(Math.max(...ys) / ystep) * ystep;
  const xstep = niceStep(xMax - Math.min(0, xMin));
  const x0 = Math.floor(Math.min(0, xMin) / xstep) * xstep, xTop = Math.ceil(xMax / xstep) * xstep;
  const X = (v) => L + ((v - x0) / (xTop - x0)) * (W - L - R), Y = (v) => H - B - (v / yTop) * (H - T - B);
  let s = "";
  for (let t = 0; t <= yTop + 1e-9; t += ystep) s += `<line x1="${L}" y1="${Y(t)}" x2="${W - R}" y2="${Y(t)}" stroke="${GRID}"/><text x="${L - 6}" y="${Y(t) + 4}" font-size="11" text-anchor="end" fill="${SOFT}">${fmt(t)}</text>`;
  for (let t = x0; t <= xTop + 1e-9; t += xstep) s += `<text x="${X(t)}" y="${H - B + 16}" font-size="11" text-anchor="middle" fill="${SOFT}">${fmt(t)}</text>`;
  s += `<line x1="${L}" y1="${T - 4}" x2="${L}" y2="${H - B}" stroke="${INK}" stroke-width="1.5"/><line x1="${L}" y1="${H - B}" x2="${W - R}" y2="${H - B}" stroke="${INK}" stroke-width="1.5"/>`;
  s += pts.map(([a, b]) => `<circle cx="${X(a)}" cy="${Y(b)}" r="5" fill="${COLORS[0]}" fill-opacity=".8"/>`).join("");
  if (data.line) { const [m, c] = data.line; s += `<line x1="${X(x0)}" y1="${Y(m * x0 + c)}" x2="${X(xTop)}" y2="${Y(m * xTop + c)}" stroke="${COLORS[1]}" stroke-width="2" stroke-dasharray="6 4"/>`; }
  if (o.xLabel) s += `<text x="${(L + W - R) / 2}" y="${H - B + 36}" font-size="13" text-anchor="middle" fill="${INK}">${esc(o.xLabel)}</text>`;
  if (o.yLabel) s += `<text x="16" y="${(T + H - B) / 2}" font-size="13" text-anchor="middle" fill="${INK}" transform="rotate(-90 16 ${(T + H - B) / 2})">${esc(o.yLabel)}</text>`;
  return s;
}
