import { BookmarkFolderFinder } from "../../core/browser/bookmarks/BookmarkFolderFinder.js";
import { WebAddress } from "./WebAddress.js";
const WRITES_BETWEEN_PAUSES = 50;
class BookmarkImporter {
  #parts;
  #links = 0;
  #folders = 0;
  #alreadyThere = 0;
  /**
   * Adds links and folders to bookmark folders, one at a time and always at the end. A link whose
   * address the folder already holds is skipped, and a folder with the same name there is filled, so
   * adding the same target again adds only what is missing.
   *
   * @param parts What it writes with.
   */
  constructor(parts) {
    this.#parts = parts;
  }
  /** @returns What was added and skipped since the importer was made, also after a failure. */
  get tally() {
    return { links: this.#links, folders: this.#folders, alreadyThere: this.#alreadyThere };
  }
  /**
   * @param target The folder to fill, made when it is missing.
   * @returns How many links the folder itself holds afterwards.
   * @throws {Error} When Vivaldi refuses a write; what was added before stays.
   */
  async add({ path, nodes }) {
    const { writer, journal } = this.#parts;
    const known = BookmarkFolderFinder.find(await writer.tree(), [...path]) !== null;
    const id = await writer.ensurePath([...path]);
    if (!known) {
      journal.record(await writer.get(id));
    }
    await this.#fill(id, nodes);
    return (await writer.children(id)).filter(({ url }) => WebAddress.of(url) !== null).length;
  }
  async #fill(parentId, nodes) {
    const there = await this.#parts.writer.children(parentId);
    const addresses = new Set(there.map(({ url }) => WebAddress.of(url)));
    const folders = new Map(there.filter(({ url, separator }) => url === void 0 && separator !== true).map(({ title, id }) => [title, id]).reverse());
    for (const node of nodes) {
      if (node.kind === "link") {
        await this.#link(parentId, node, addresses);
      } else {
        await this.#folder(parentId, node, folders);
      }
    }
  }
  async #link(parentId, { title, url }, addresses) {
    const address = WebAddress.of(url);
    if (address === null || addresses.has(address)) {
      this.#alreadyThere += address === null ? 0 : 1;
      return;
    }
    addresses.add(address);
    await this.#create({ parentId, title, url: address });
    this.#links += 1;
    await this.#breathe();
  }
  async #folder(parentId, { title, children }, folders) {
    let id = folders.get(title);
    if (id === void 0) {
      id = (await this.#create({ parentId, title })).id;
      folders.set(title, id);
      this.#folders += 1;
      await this.#breathe();
    }
    await this.#fill(id, children);
  }
  async #create(details) {
    const node = await this.#parts.writer.create(details);
    this.#parts.journal.record({ id: node.id, title: node.title, url: node.url, parentId: details.parentId });
    return node;
  }
  async #breathe() {
    if ((this.#links + this.#folders) % WRITES_BETWEEN_PAUSES === 0) {
      await this.#parts.pause();
    }
  }
}
export {
  BookmarkImporter
};
