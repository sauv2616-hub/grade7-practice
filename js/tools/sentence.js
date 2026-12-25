// Sentence builder for explaining and justifying: choose a claim, pick the evidence, then complete the reason.
// The full explanation is shown as a sentence as it is built. Response: { claim, evidence: [...], reason }.
import { el } from "../dom.js?v=202612251759";

export function mount(root, cfg) {
  const st = { claim: null, evidence: new Set(), reason: null };
  let locked = false;
  const preview = el("div", { class: "notice", "aria-live": "polite", style: "margin-top:10px" });
  const group = (title, items, multi, onPick) => {
    const box = el("div", { class: "choice-list" });
    const btns = items.map((t, i) => {
      const b = el("button", { type: "button", class: "choice", "aria-pressed": "false" });
      b.innerHTML = t;
      b.onclick = () => {
        if (locked) return;
        onPick(i);
        btns.forEach((x, j) => x.setAttribute("aria-pressed", String(multi ? st.evidence.has(j) : (title === "claim" ? st.claim === j : st.reason === j))));
        render();
      };
      box.append(b);
      return b;
    });
    return [box, btns];
  };
  const [claimBox, cb] = group("claim", cfg.claims, false, (i) => (st.claim = i));
  const [evBox, eb] = group("evidence", cfg.evidence, true, (i) => (st.evidence.has(i) ? st.evidence.delete(i) : st.evidence.add(i)));
  const [reasonBox, rb] = group("reason", cfg.reasons, false, (i) => (st.reason = i));
  root.append(
    el("h3", {}, "1. Choose your claim"), claimBox,
    el("h3", { style: "margin-top:12px" }, `2. Pick the evidence${cfg.evidenceCount ? ` (choose ${cfg.evidenceCount})` : " (choose all that support your claim)"}`), evBox,
    el("h3", { style: "margin-top:12px" }, `3. Complete the reason: “${cfg.reasonStem ?? "This shows my claim is true because"} …”`), reasonBox,
    preview);
  function render() {
    const parts = [];
    if (st.claim !== null) parts.push(cfg.claims[st.claim]);
    if (st.evidence.size) parts.push([...st.evidence].sort().map((i) => cfg.evidence[i]).join(" "));
    if (st.reason !== null) parts.push(`${cfg.reasonStem ?? "This shows my claim is true because"} ${cfg.reasons[st.reason]}`);
    preview.innerHTML = parts.length ? parts.join(" ") : "Your explanation will appear here.";
  }
  render();
  return {
    get: () => (st.claim === null || !st.evidence.size || st.reason === null ? null : { claim: st.claim, evidence: [...st.evidence].sort((a, b) => a - b), reason: st.reason }),
    lock: () => { locked = true; [...cb, ...eb, ...rb].forEach((b) => (b.disabled = true)); },
    focus: () => cb[0]?.focus(),
  };
}
