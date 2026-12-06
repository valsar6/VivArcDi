import { LabelKeys } from "../../core/browser/LinkLabels.js";
import { TabData } from "../../core/tabs/TabData.js";
import { IconSync } from "./IconSync.js";
import { LabelPlaces, PAGE_TOKEN } from "./LabelPlaces.js";
const NAME_ENTRY = "name:";
class LabelSync {
  #parts;
  #places;
  #icons;
  #known = /* @__PURE__ */ new Map();
  #later = /* @__PURE__ */ new Set();
  #queue = Promise.resolve();
  #stopListening = null;
  #warned = false;
  /**
   * Carries the custom names of saved rows and tiles through Vivaldi Sync, in the workspace settings
   * of 030: `name:uuid:<uuid>` for a link from a bookmark and `name:page:<address key>` for a tile
   * made from a pinned tab, with the name as the value and null for a removed name. The icons of folders
   * travel through `IconSync`; the icons of rows and the favicons stay on this computer. A name
   * applied from the store is not written back.
   *
   * @param parts The labels, the settings and what places a link in a workspace.
   */
  constructor(parts) {
    this.#parts = parts;
    this.#places = new LabelPlaces(parts.names, parts.folders);
    this.#icons = new IconSync({ ...parts, places: this.#places });
  }
  /**
   * Remembers the names as they are and writes the next changes to the store.
   */
  start() {
    this.#known = new Map([...this.#parts.labels.all()].map(([key, label]) => [key, label.name]));
    this.#stopListening = this.#parts.labels.onChange((event) => this.#changed(event));
    this.#icons.start();
  }
  /**
   * Stops listening to the labels.
   */
  stop() {
    this.#stopListening?.();
    this.#stopListening = null;
    this.#icons.stop();
  }
  /**
   * @returns A promise that settles when the names written so far reached the store; never rejects.
   */
  settled() {
    return this.#queue.then(() => this.#icons.settled());
  }
  /**
   * Run after a sync pass: tries again the names that had to wait, then gives each label the name
   * the store holds for its link. Never throws.
   */
  async apply() {
    await this.#queue;
    try {
      await this.#retry();
      const tree = await this.#parts.bookmarks.getTree();
      for (const area of this.#places.areas()) {
        await this.#applyArea(area, await this.#parts.settings.all(area), tree);
      }
    } catch (error) {
      this.#warn(error);
    }
    await this.#icons.apply();
  }
  #changed({ key, fromSync }) {
    const name = this.#parts.labels.get(key)?.name;
    const changed = this.#known.get(key) !== name;
    this.#known.set(key, name);
    if (!fromSync && changed) {
      this.#queue = this.#queue.then(() => this.#write(key));
    }
  }
  async #write(key) {
    try {
      const place = await this.#place(key, await this.#parts.bookmarks.getTree());
      if (place === "later") {
        this.#later.add(key);
      } else if (place !== null) {
        this.#later.delete(key);
        await this.#parts.settings.set(place.area, `${NAME_ENTRY}${place.token}`, this.#parts.labels.get(key)?.name ?? null);
      }
    } catch (error) {
      this.#warn(error);
    }
  }
  async #retry() {
    for (const key of [...this.#later]) {
      await this.#write(key);
    }
  }
  async #place(key, tree) {
    return key.startsWith(PAGE_TOKEN) ? this.#pagePlace(key) : this.#places.place(key, tree);
  }
  async #pagePlace(key) {
    const pinned = await this.#parts.tabs.query({ pinned: true, currentWindow: true });
    const tab = pinned.find((candidate) => LabelKeys.page(candidate) === key);
    if (tab === void 0) {
      return null;
    }
    const workspaceId = TabData.of(tab);
    const area = this.#parts.names.nameOf(workspaceId);
    return workspaceId !== null && area === null ? null : { area, token: key };
  }
  async #applyArea(area, settings, tree) {
    for (const [entry, value] of Object.entries(settings)) {
      const key = entry.startsWith(NAME_ENTRY) ? this.#places.keyOf(entry.slice(NAME_ENTRY.length), area, tree) : null;
      if (key !== null && (value === null || typeof value === "string" && value !== "")) {
        await this.#applyName(key, value);
      }
    }
  }
  async #applyName(key, name) {
    if (this.#parts.labels.get(key)?.name !== (name ?? void 0)) {
      await this.#parts.labels.set(key, { name }, { fromSync: true });
    }
  }
  #warn(error) {
    if (!this.#warned) {
      this.#warned = true;
      this.#parts.logger.warn("the names of saved tabs cannot be synced", error);
    }
  }
}
export {
  LabelSync
};
