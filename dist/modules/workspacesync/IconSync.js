import { LabelKeys } from "../../core/browser/LinkLabels.js";
const ICON_ENTRY = "icon:";
const FORMAT_VERSION = 1;
const symbolOf = (label) => label?.icon !== void 0 && "symbol" in label.icon ? label.icon.symbol : void 0;
const readValue = (value) => {
  if (value === null) {
    return { symbol: void 0 };
  }
  const { v, symbol } = typeof value === "object" ? value : {};
  return v === FORMAT_VERSION && typeof symbol === "string" && symbol !== "" ? { symbol } : null;
};
class IconSync {
  #parts;
  #known = /* @__PURE__ */ new Map();
  #later = /* @__PURE__ */ new Set();
  #queue = Promise.resolve();
  #stopListening = null;
  #warned = false;
  /**
   * Carries the symbol of a folder through Vivaldi Sync, in the workspace settings of 030, under
   * `icon:uuid:<uuid>` with `{ "v": 1, "symbol": "<id>" }` as the value and null for a removed icon.
   * Only folders carry icons. A value that is not of that form, such as one of a newer version, is
   * ignored and never overwritten or deleted. An icon applied from the store is not written back.
   *
   * @param parts The labels, the settings and what places a folder in a workspace.
   */
  constructor(parts) {
    this.#parts = parts;
  }
  /**
   * Remembers the icons as they are and writes the next changes to the store.
   */
  start() {
    this.#known = new Map([...this.#parts.labels.all()].map(([key, label]) => [key, symbolOf(label)]));
    this.#stopListening = this.#parts.labels.onChange((event) => this.#changed(event));
  }
  /**
   * Stops listening to the labels.
   */
  stop() {
    this.#stopListening?.();
    this.#stopListening = null;
  }
  /**
   * @returns A promise that settles when the icons written so far reached the store; never rejects.
   */
  settled() {
    return this.#queue;
  }
  /**
   * Run after a sync pass: tries again the icons that had to wait, then gives each folder the icon
   * the store holds for it. Never throws.
   */
  async apply() {
    await this.#queue;
    try {
      for (const key of [...this.#later]) {
        await this.#write(key);
      }
      const tree = await this.#parts.bookmarks.getTree();
      for (const area of this.#parts.places.areas()) {
        await this.#applyArea(area, await this.#parts.settings.all(area), tree);
      }
    } catch (error) {
      this.#warn(error);
    }
  }
  #changed({ key, fromSync }) {
    const symbol = symbolOf(this.#parts.labels.get(key));
    const changed = this.#known.get(key) !== symbol;
    this.#known.set(key, symbol);
    if (!fromSync && changed) {
      this.#queue = this.#queue.then(() => this.#write(key));
    }
  }
  async #write(key) {
    try {
      const place = this.#parts.places.place(key, await this.#parts.bookmarks.getTree());
      if (place === "later") {
        this.#later.add(key);
      } else if (place !== null && place.node.children !== void 0) {
        this.#later.delete(key);
        const symbol = symbolOf(this.#parts.labels.get(key));
        await this.#parts.settings.set(place.area, `${ICON_ENTRY}${place.token}`, symbol === void 0 ? null : { v: FORMAT_VERSION, symbol });
      }
    } catch (error) {
      this.#warn(error);
    }
  }
  async #applyArea(area, settings, tree) {
    for (const [entry, value] of Object.entries(settings)) {
      const node = entry.startsWith(ICON_ENTRY) ? this.#parts.places.locate(entry.slice(ICON_ENTRY.length), area, tree) : null;
      const read = readValue(value);
      if (node?.children !== void 0 && read !== null) {
        await this.#applySymbol(LabelKeys.bookmark(node.id), read.symbol);
      }
    }
  }
  async #applySymbol(key, symbol) {
    if (symbolOf(this.#parts.labels.get(key)) !== symbol) {
      await this.#parts.labels.set(key, { icon: symbol === void 0 ? null : { symbol } }, { fromSync: true });
    }
  }
  #warn(error) {
    if (!this.#warned) {
      this.#warned = true;
      this.#parts.logger.warn("the icons of folders cannot be synced", error);
    }
  }
}
export {
  IconSync
};
