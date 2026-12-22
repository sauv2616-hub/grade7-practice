// The interactive tools. Each mount(root, config, ctx) returns { get(), lock(), focus() }.
// If config.ask is set, the tool is for exploring only and the answer is given in the "ask" answer area below it.
const LOADERS = {
  numberline: () => import("./numberline.js"),
  grid: () => import("./grid.js"),
  tiles: () => import("./tiles.js"),
  blocks: () => import("./blocks.js"),
  survey: () => import("./survey.js"),
  graph: () => import("./graph.js"),
  infographic: () => import("./infographic.js"),
  shape3d: () => import("./shape3d.js"),
  compass: () => import("./compass.js"),
  net: () => import("./net.js"),
  budget: () => import("./budget.js"),
  sentence: () => import("./sentence.js"),
};

export function mountTool(root, w, ctx) {
  const holder = document.createElement("div");
  holder.className = "tool";
  holder.textContent = "Loading…";
  root.append(holder);
  const askHolder = document.createElement("div");
  askHolder.className = "answer-area";
  if (w.config.ask) root.append(askHolder);
  let api = null, askApi = null;
  const ready = Promise.all([
    LOADERS[w.tool]().then((m) => { holder.textContent = ""; api = m.mount(holder, w.config, ctx); return api; }),
    w.config.ask ? import("../widgets/index.js").then((m) => { askApi = m.mountWidget(askHolder, w.config.ask, ctx); return askApi; }) : null,
  ]).catch(() => { holder.textContent = "This tool could not load. Check your internet connection and reload the page."; });
  return {
    ready,
    get: () => (w.config.ask ? (askApi ? askApi.get() : null) : (api ? api.get() : null)),
    lock: () => ready.then(() => { api?.lock(); askApi?.lock(); }),
    focus: () => (askApi ?? api)?.focus?.(),
  };
}
