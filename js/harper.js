// Spelling and grammar suggestions from Harper (rule-based, runs in the browser, Canadian English).
// Loaded only when a student first asks for a check.
let linterPromise = null;

async function getLinter() {
  if (!linterPromise) {
    linterPromise = (async () => {
      const mod = await import("../vendor/harper/harper.js?v=202612252317");
      // The checker's binary is stored in three parts (each under the upload size limit) and joined here.
      const parts = await Promise.all([0, 1, 2].map(async (i) => {
        const res = await fetch(new URL(`../vendor/harper/harper.wasm.part${i}`, import.meta.url));
        if (!res.ok) throw new Error("checker download failed");
        return new Uint8Array(await res.arrayBuffer());
      }));
      const url = URL.createObjectURL(new Blob(parts, { type: "application/wasm" }));
      const binary = mod.createBinaryModuleFromUrl(url, "full");
      const linter = new mod.LocalLinter({ binary, dialect: mod.Dialect.Canadian });
      await linter.setup();
      return linter;
    })();
    linterPromise.catch(() => { linterPromise = null; });
  }
  return linterPromise;
}

/** Returns [{ text, message, suggestions[] }] for the given writing. */
export async function lintText(text) {
  if (!text.trim()) return [];
  const linter = await getLinter();
  const lints = await linter.lint(text);
  return lints.map((l) => {
    const span = l.span();
    return {
      text: text.slice(span.start, span.end),
      message: l.message(),
      suggestions: l.suggestions().map((s) => s.get_replacement_text ? s.get_replacement_text() : String(s)).filter(Boolean),
    };
  });
}
