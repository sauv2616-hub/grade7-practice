// Picks the right answer area for a question.
import { mountChoice, mountClick, mountFields, mountMatch, mountNumber, mountOrder } from "./basic.js?v=202612251759";
import { mountWriting } from "./writing.js?v=202612251759";
import { mountTool } from "../tools/index.js?v=202612251759";

export function mountWidget(root, w, ctx) {
  switch (w.kind) {
    case "number":
    case "text": return mountNumber(root, w, ctx);
    case "choice": return mountChoice(root, w, ctx);
    case "order": return mountOrder(root, w, ctx);
    case "click": return mountClick(root, w, ctx);
    case "fields": return mountFields(root, w, ctx);
    case "match": return mountMatch(root, w, ctx);
    case "writing": return mountWriting(root, w, ctx);
    case "tool": return mountTool(root, w, ctx);
    default: throw new Error("Unknown answer type " + w.kind);
  }
}
