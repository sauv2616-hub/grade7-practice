// The student's own ship, sub, apprentice or explorer on the home screen, wearing what they bought in the points shop.
// A ship's paint shows straight away; a new craft or a fitted part comes from the game's own models, loaded only when worn.
// The apprentice and the explorer always come from the game's models (always: true).
import { T } from "../engine/stage.js?v=202612252317";

/** hull: what the scene starts with. base(w): paints it. Returns wear(outfit). */
export function dock({ st, world, hull, base = () => {}, always = false, size = 0 }) {
  let mine = null, turn = 0, was = "";
  const show = (own) => hull.children.forEach((c) => (c.visible = c === mine ? own : !own));
  const drop = () => { if (!mine) return; const g = mine; show(false); mine = null; hull.remove(g); };
  async function fit(w, n) {
    const { skinOf } = await import("./run.js?v=202612252317"), { m, k } = await skinOf(world, st); if (n !== turn) return;
    const g = m.craft(k, w), lights = []; g.traverse((o) => { if (o.isLight) lights.push(o); if (o.isMesh) o.castShadow = true; }); lights.forEach((l) => l.removeFromParent());
    // as big as the hull it replaces (engine flames aside), however wide the new one is
    drop(); const sizeOf = (o) => { const b = new T.Box3(), c = o.clone(); c.position.set(0, 0, 0); c.rotation.set(0, 0, 0); c.scale.setScalar(1); c.updateMatrixWorld(true); c.traverse((q) => { if (q.isMesh && !q.material.isShaderMaterial && !q.material.transparent) b.expandByObject(q); }); return { s: b.getSize(new T.Vector3()), c: b.getCenter(new T.Vector3()) }; };
    if (size) { const holder = new T.Group(); holder.add(g); g.scale.setScalar(size); mine = holder; hull.add(holder); show(true); if (st.renderer?.shadowMap) st.renderer.shadowMap.needsUpdate = true; st.kick?.(); return; }
    show(false); const A = sizeOf(hull), B = sizeOf(g), n1 = A.s.z / Math.max(B.s.z, B.s.x * 1.1), holder = new T.Group(); holder.add(g); g.scale.setScalar(n1); g.position.copy(A.c).addScaledVector(B.c, -n1);
    let first = null; g.traverse((o) => { if (o.isMesh) first ||= o; }); if (first && g.userData.tick) first.onBeforeRender = () => g.userData.tick(performance.now() / 1000);
    mine = holder; hull.add(holder); show(true); st.kick?.();
  }
  if (always) hull.children.forEach((c) => (c.visible = false));
  return (w) => {
    base(w); const key = always || w.craft || w.part ? `${w.craft}-${w.part}-${w.colour}` : ""; if (key === was) { if (mine) show(true); return; } was = key; const n = ++turn;
    if (!key) return drop(); fit(w, n).catch((e) => { console.error(e); was = ""; if (!mine) show(false); });
  };
}
