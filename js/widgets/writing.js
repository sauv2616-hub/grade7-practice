// Open writing (2–4 sentences). Layer 2: a free rule-based spelling and grammar checker (Harper) that runs in the
// browser; its suggestions only guide the student. Layer 3: a self-check list. Layer 4: the teacher queue (server).
import { el } from "../dom.js?v=202612252156";
import { lintText } from "../harper.js?v=202612252156";

export function mountWriting(root, w) {
  const ta = el("textarea", { class: "text", rows: "5", maxlength: "600", "aria-label": "Your writing", spellcheck: "true", lang: "en-CA", placeholder: `Write ${w.minSentences} to ${w.maxSentences} sentences.` });
  const count = el("div", { class: "muted small" });
  const lintBox = el("div", { class: "lint" });
  const checkBtn = el("button", { type: "button", class: "btn ghost small" }, "Check spelling and grammar");
  const checks = el("div", { class: "checklist" }, el("p", { class: "small muted" }, "Before you send it, check:"),
    ...w.checklist.map((c) => el("label", {}, el("input", { type: "checkbox" }), el("span", {}, c))));
  root.append(el("div", { class: "writing stack" }, ta, count, el("div", { class: "row" }, checkBtn), lintBox, checks));

  const update = () => {
    const n = (ta.value.match(/[^.!?]+[.!?]+/g) || []).length;
    count.textContent = n === 1 ? "1 sentence" : `${n} sentences`;
  };
  ta.addEventListener("input", update);
  update();

  checkBtn.addEventListener("click", async () => {
    lintBox.textContent = "Checking…";
    try {
      const notes = await lintText(ta.value);
      lintBox.innerHTML = "";
      if (!notes.length) { lintBox.append(el("p", { class: "small" }, "No suggestions. Read it once more yourself to be sure.")); return; }
      lintBox.append(el("p", { class: "small muted" }, "Suggestions (the checker can be wrong; you decide):"),
        el("ul", { class: "small" }, ...notes.slice(0, 8).map((n) => el("li", {}, `“${n.text}”: ${n.message}${n.suggestions.length ? ` Try: ${n.suggestions.slice(0, 3).join(", ")}` : ""}`))));
    } catch {
      lintBox.textContent = "The checker isn't available right now. Read your writing aloud to check it.";
    }
  });

  return {
    writing: true,
    get: () => (ta.value.trim() ? { text: ta.value.trim(), checks: [...checks.querySelectorAll("input")].map((c) => c.checked) } : null),
    lock: () => { ta.disabled = true; checkBtn.disabled = true; },
    focus: () => ta.focus(),
  };
}
