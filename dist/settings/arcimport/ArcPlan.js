import { WebAddress } from "./WebAddress.js";
const OPEN_TABS_FOLDER = "Open tabs from Arc";
const NAMELESS_SPACE = "Space";
const FIRST_REPEAT = 2;
const linksOf = (nodes) => nodes.flatMap((node) => node.kind === "link" ? [node] : linksOf(node.children));
const foldersOf = (nodes) => nodes.reduce((sum, node) => node.kind === "link" ? sum : sum + 1 + foldersOf(node.children), 0);
const webOnly = (nodes) => nodes.flatMap((node) => {
  if (node.kind === "folder") {
    return [{ ...node, children: webOnly(node.children) }];
  }
  return WebAddress.of(node.url) === null ? [] : [node];
});
const deeper = (nodes, levels) => nodes.reduce((sum, node) => node.kind === "link" ? sum : sum + (levels > 0 ? 0 : 1) + deeper(node.children, levels - 1), 0);
class ArcPlan {
  /**
   * @param sidebar What the file holds.
   * @returns The distinct web pages among the Favorites, and one row for each space in Arc's order.
   */
  static preview(sidebar) {
    const names = ArcPlan.#names(sidebar);
    return {
      favorites: ArcPlan.#favorites(sidebar).length,
      spaces: sidebar.spaces.map(({ pinned, open }, index) => {
        const kept = webOnly(pinned);
        return { name: names[index] ?? NAMELESS_SPACE, folders: foldersOf(kept), links: linksOf(kept).length, openTabs: linksOf(webOnly(open)).length };
      })
    };
  }
  /**
   * Turns the file and the choices into what is written where. It writes nothing.
   *
   * @param sidebar What the file holds.
   * @param choices What the user chose.
   * @param options The options of the modules that show the result.
   * @returns The folders to fill, the Favorites first, and what is left out.
   */
  static of(sidebar, choices, options) {
    const names = ArcPlan.#names(sidebar);
    const chosen = sidebar.spaces.flatMap((space, index) => choices.spaces.has(index) ? [{ space, name: names[index] ?? NAMELESS_SPACE }] : []);
    const spaces = chosen.map(({ space, name }) => {
      const nodes = [...webOnly(space.pinned), ...choices.openTabs ? ArcPlan.#openTabs(space.open) : []];
      return { path: ArcPlan.#rootOf(name, options), workspace: name, nodes, color: space.color };
    });
    const favorites = choices.favorites ? [{ path: options.favoritesFolder, workspace: null, nodes: ArcPlan.#favorites(sidebar), color: null }] : [];
    const read = [...choices.favorites ? sidebar.favorites : [], ...chosen.flatMap(({ space }) => [...space.pinned, ...choices.openTabs ? space.open : []])];
    return {
      targets: [...favorites, ...spaces].filter(({ workspace, nodes }) => workspace !== null || nodes.length > 0),
      notWebPages: linksOf(read).length - linksOf(webOnly(read)).length,
      foldersTooDeep: spaces.reduce((sum, { nodes }) => sum + deeper(nodes, options.maxDepth), 0)
    };
  }
  static #favorites(sidebar) {
    const seen = /* @__PURE__ */ new Set();
    return linksOf(webOnly(sidebar.favorites)).filter((node) => {
      const address = node.kind === "link" ? WebAddress.of(node.url) : null;
      return !seen.has(address) && seen.add(address);
    });
  }
  static #openTabs(open) {
    const children = webOnly(open);
    return children.length === 0 ? [] : [{ kind: "folder", title: OPEN_TABS_FOLDER, children }];
  }
  static #rootOf(name, { roots }) {
    const root = roots.rootFor(name);
    return root.length > 0 ? root : [...roots.base, name];
  }
  static #names(sidebar) {
    const given = sidebar.spaces.map(({ name }) => name || NAMELESS_SPACE);
    const taken = /* @__PURE__ */ new Set();
    return given.map((name, index) => {
      const free = (candidate) => !taken.has(candidate) && (candidate === name || !given.includes(candidate));
      let unique = given.indexOf(name) === index ? name : `${name} (${FIRST_REPEAT})`;
      for (let count = FIRST_REPEAT + 1; !free(unique); count += 1) {
        unique = `${name} (${count})`;
      }
      taken.add(unique);
      return unique;
    });
  }
}
export {
  ArcPlan,
  OPEN_TABS_FOLDER
};
