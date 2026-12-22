// Tiny DOM helpers.
export function el(tag, attrs = {}, ...kids) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") n.className = v;
    else if (k === "html") n.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v === true ? "" : String(v));
  }
  for (const k of kids.flat()) {
    if (k === null || k === undefined || k === false) continue;
    n.append(k instanceof Node ? k : document.createTextNode(String(k)));
  }
  return n;
}

export function html(tag, attrs, inner) {
  const n = el(tag, attrs);
  n.innerHTML = inner;
  return n;
}

export function clear(n) { while (n.firstChild) n.removeChild(n.firstChild); return n; }

export function svgEl(tag, attrs = {}) {
  const n = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [k, v] of Object.entries(attrs)) if (v !== undefined && v !== null) n.setAttribute(k, String(v));
  return n;
}

export function announce(text) {
  let live = document.getElementById("live");
  if (!live) { live = el("div", { id: "live", class: "sr", "aria-live": "polite" }); document.body.append(live); }
  live.textContent = "";
  setTimeout(() => (live.textContent = text), 30);
}
