// Real artwork slots. Every drawing in the three worlds is made in code; any slot listed here is shown as an
// image file instead (from web/art/), and the code drawing stays as the fallback if the file is missing or slow.
// To add art: put the file in web/art/ and add its key here. See docs/art-plan.md for the list, sizes and style.
// Images must be small enough for Chromebooks: JPEG (or PNG when transparent), at the sizes in the art plan.

export const ART = {
  // "picker.space": "art/picker-space.jpg?v=202612252100",
  // "space.surface.math": "art/space-surface-math.jpg?v=202612252100",
  // "map.vignette.B": "art/map-vignette-B.jpg?v=202612252100",
  // Field Journal painted specimens (mastered stage only): Meshy pictures (2026-12-22) on the journal's cream paper.
  "journal.specimen.nautilus": "art/journal-nautilus.jpg?v=202612252100",
  "journal.specimen.scallop": "art/journal-scallop.jpg?v=202612252100",
  "journal.specimen.snail": "art/journal-snail.jpg?v=202612252100",
  "journal.specimen.beetle": "art/journal-beetle.jpg?v=202612252100",
  "journal.specimen.fern": "art/journal-fern.jpg?v=202612252100",
  "journal.specimen.pinecone": "art/journal-pinecone.jpg?v=202612252100",
  "journal.specimen.leaf": "art/journal-leaf.jpg?v=202612252100",
  "journal.specimen.mushroom": "art/journal-mushroom.jpg?v=202612252100",
  "journal.specimen.acorn": "art/journal-acorn.jpg?v=202612252100",
  "journal.specimen.butterfly": "art/journal-butterfly.jpg?v=202612252100",
  "journal.specimen.dragonfly": "art/journal-dragonfly.jpg?v=202612252100",
  "journal.specimen.moth": "art/journal-moth.jpg?v=202612252100",
  "journal.specimen.feather": "art/journal-feather.jpg?v=202612252100",
  "journal.specimen.flower": "art/journal-flower.jpg?v=202612252100",
  // Deep Space facilities: Meshy pictures (2026-12-22), background cut out, 256-colour PNG.
  "space.facility.B": "art/space-facility-B.png?v=202612252100",
  "space.facility.C": "art/space-facility-C.png?v=202612252100",
  "space.facility.D": "art/space-facility-D.png?v=202612252100",
  "space.facility.E": "art/space-facility-E.png?v=202612252100",
  "space.facility.F": "art/space-facility-F.png?v=202612252100",
  "space.facility.LB2": "art/space-facility-LB2.png?v=202612252100",
  "space.facility.LB3": "art/space-facility-LB3.png?v=202612252100",
};

export function artSrc(key) { return ART[key] || null; }

/** An <img> for a slot, or null when the slot has no art yet. If the file fails to load, fallback() is used. */
export function artImg(key, { alt = "", cls = "", fallback = null } = {}) {
  const src = artSrc(key);
  if (!src) return null;
  const img = document.createElement("img");
  img.src = src; img.alt = alt; img.decoding = "async"; img.loading = "lazy";
  if (cls) img.className = cls;
  if (!alt) img.setAttribute("aria-hidden", "true");
  img.addEventListener("error", () => { const f = fallback?.(); if (f) img.replaceWith(f); else img.remove(); }, { once: true });
  return img;
}
