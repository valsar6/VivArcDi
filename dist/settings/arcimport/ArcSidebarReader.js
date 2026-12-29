import { ArcColorReader } from "./ArcColorReader.js";
const UNTITLED = "Untitled";
const SPLIT_SEPARATOR = " + ";
const objectOf = (value) => typeof value === "object" && value !== null && !Array.isArray(value) ? value : {};
const listOf = (value) => Array.isArray(value) ? value : [];
const textOf = (value) => typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
const isId = (value) => typeof value === "string";
class ArcFormatError extends Error {
  name = "ArcFormatError";
}
class ArcSidebarReader {
  #items;
  constructor(items) {
    this.#items = new Map(items.map(objectOf).flatMap((item) => isId(item["id"]) ? [[item["id"], item]] : []));
  }
  /**
   * @param text The text of the file.
   * @returns Its Favorites and spaces, in Arc's order.
   * @throws {ArcFormatError} When the text is not JSON or holds no spaces.
   */
  static read(text) {
    const containers = listOf(objectOf(ArcSidebarReader.#parse(text)["sidebar"])["containers"]).map(objectOf);
    const container = containers.find((candidate) => Array.isArray(candidate["spaces"])) ?? {};
    const spaces = listOf(container["spaces"]).map(objectOf).filter((space) => Array.isArray(space["newContainerIDs"]));
    if (spaces.length === 0) {
      throw new ArcFormatError("the file holds no spaces of Arc");
    }
    const reader = new ArcSidebarReader(listOf(container["items"]));
    return {
      favorites: listOf(container["topAppsContainerIDs"]).flatMap((id) => reader.#inside(id)),
      spaces: spaces.map((space) => reader.#space(space))
    };
  }
  #space(space) {
    const { pinned, open } = ArcSidebarReader.#containers(listOf(space["newContainerIDs"]));
    return { name: textOf(space["title"]), pinned: this.#inside(pinned), open: this.#inside(open), color: ArcColorReader.read(space["customInfo"]) };
  }
  #inside(id) {
    const item = isId(id) ? this.#items.get(id) : void 0;
    return item === void 0 ? [] : this.#children(item, /* @__PURE__ */ new Set([id]));
  }
  #children(item, above) {
    return listOf(item["childrenIds"]).flatMap((id) => {
      const child = isId(id) && !above.has(id) ? this.#items.get(id) : void 0;
      return child === void 0 ? [] : this.#nodes(child, /* @__PURE__ */ new Set([...above, id]));
    });
  }
  #nodes(item, above) {
    const data = objectOf(item["data"]);
    if ("tab" in data) {
      return ArcSidebarReader.#link(textOf(item["title"]), objectOf(data["tab"]));
    }
    const children = this.#children(item, above);
    if ("list" in data) {
      return [ArcSidebarReader.#folder(textOf(item["title"]), children)];
    }
    if ("splitView" in data) {
      const names = children.map(({ title }) => title).join(SPLIT_SEPARATOR);
      return children.length === 0 ? [] : [ArcSidebarReader.#folder(textOf(item["title"]) || names, children)];
    }
    return children;
  }
  static #link(title, tab) {
    const url = textOf(tab["savedURL"]);
    return url === "" ? [] : [{ kind: "link", title: title || textOf(tab["savedTitle"]) || url, url }];
  }
  static #folder(title, children) {
    return { kind: "folder", title: title || UNTITLED, children };
  }
  static #containers(marked) {
    const ids = marked.filter(isId);
    const after = (marker) => marked.filter((value, index) => isId(value) && marker in objectOf(marked[index - 1])).at(0);
    const pinned = after("pinned");
    const open = after("unpinned");
    if (pinned === void 0 && open === void 0) {
      return { pinned: ids[0], open: ids[1] };
    }
    return { pinned: pinned ?? ids.find((id) => id !== open), open: open ?? ids.find((id) => id !== pinned) };
  }
  static #parse(text) {
    try {
      return objectOf(JSON.parse(text));
    } catch {
      throw new ArcFormatError("the file is not JSON");
    }
  }
}
export {
  ArcFormatError,
  ArcSidebarReader
};
