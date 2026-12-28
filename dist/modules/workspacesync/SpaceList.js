import { BookmarkFolderFinder } from "../../core/browser/bookmarks/BookmarkFolderFinder.js";
const SPACES = "Spaces";
const URL_PREFIX = "https://vivarcdi.invalid/space/";
class SpaceList {
  #reader;
  #writer;
  #folder;
  /**
   * The list of workspaces in the sync store: the folder `Spaces` of the sync folder, with one
   * bookmark for each workspace in Vivaldi's order. The title is the name, the address ends with
   * the sync id and the description holds the icon as JSON. Reading never creates anything.
   *
   * @param reader Read-only bookmarks.
   * @param writer The only way to change bookmarks.
   * @param folder The title of the sync folder.
   */
  constructor(reader, writer, folder) {
    this.#reader = reader;
    this.#writer = writer;
    this.#folder = folder;
  }
  /**
   * @returns The workspaces of the store, in order; null when the list folder does not exist.
   */
  async read() {
    const folder = BookmarkFolderFinder.find(await this.#reader.getTree(), [this.#folder, SPACES]);
    return folder === null ? null : (folder.children ?? []).flatMap((node) => SpaceList.#entryOf(node) ?? []);
  }
  /**
   * Makes the list in the store equal to the given one, touching only what differs.
   *
   * @param entries The workspaces to keep, in order.
   */
  async write(entries) {
    const parentId = await this.#writer.ensurePath([this.#folder, SPACES]);
    const kept = await this.#dropUnwanted(parentId, entries);
    await this.#moveKept(parentId, kept, entries);
    for (const [index, entry] of entries.entries()) {
      const existing = kept.find((node) => SpaceList.#idOf(node) === entry.syncId);
      if (existing === void 0) {
        await this.#add(parentId, entry, index);
      } else {
        await this.#refresh(existing, entry);
      }
    }
  }
  /**
   * Adds one workspace at the end of the list and touches no other.
   *
   * @param entry The workspace to add.
   */
  async append(entry) {
    await this.#add(await this.#writer.ensurePath([this.#folder, SPACES]), entry);
  }
  async #add(parentId, entry, index) {
    const node = await this.#writer.create({ parentId, index, title: entry.name, url: `${URL_PREFIX}${entry.syncId}` });
    await this.#writer.describe(node.id, SpaceList.#describe(entry));
  }
  async #moveKept(parentId, kept, entries) {
    const order = kept.map((node) => node.id);
    for (const [wanted, entry] of entries.entries()) {
      const node = kept.find((candidate) => SpaceList.#idOf(candidate) === entry.syncId);
      if (node === void 0) {
        continue;
      }
      const current = order.indexOf(node.id);
      if (current !== wanted) {
        await this.#writer.move(node.id, { parentId, index: current < wanted ? wanted + 1 : wanted });
        order.splice(current, 1);
        order.splice(Math.min(wanted, order.length), 0, node.id);
      }
    }
  }
  async #refresh(node, entry) {
    if (node.title !== entry.name) {
      await this.#writer.update(node.id, entry.name);
    }
    if (node.description !== SpaceList.#describe(entry)) {
      await this.#writer.describe(node.id, SpaceList.#describe(entry));
    }
  }
  async #dropUnwanted(parentId, entries) {
    const wanted = new Set(entries.map(({ syncId }) => syncId));
    const seen = /* @__PURE__ */ new Set();
    const kept = [];
    for (const node of await this.#writer.children(parentId)) {
      const id = SpaceList.#idOf(node);
      if (id !== null && wanted.has(id) && !seen.has(id)) {
        seen.add(id);
        kept.push(node);
      } else {
        await (node.children === void 0 ? this.#writer.remove(node.id) : this.#writer.removeTree(node.id));
      }
    }
    return kept;
  }
  static #idOf(node) {
    return node.url?.startsWith(URL_PREFIX) === true ? node.url.slice(URL_PREFIX.length) : null;
  }
  static #describe({ icon, iconId }) {
    return JSON.stringify({ icon, iconId });
  }
  static #entryOf(node) {
    const syncId = SpaceList.#idOf(node);
    if (syncId === null || syncId === "") {
      return null;
    }
    const { icon, iconId } = SpaceList.#parse(node.description);
    return { syncId, name: node.title, icon: typeof icon === "string" ? icon : null, iconId: typeof iconId === "number" ? iconId : null };
  }
  static #parse(description) {
    try {
      const parsed = JSON.parse(description ?? "{}");
      return typeof parsed === "object" && parsed !== null ? parsed : {};
    } catch {
      return {};
    }
  }
}
export {
  SpaceList
};
