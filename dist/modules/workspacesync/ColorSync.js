import { SpaceColors } from "../../shared/look/SpaceColor.js";
const COLOR_ENTRY = "themeColor";
class ColorSync {
  #parts;
  #later = /* @__PURE__ */ new Set();
  #queue = Promise.resolve();
  #stopListening = null;
  #warned = false;
  /**
   * Carries the color of each workspace through Vivaldi Sync, in the workspace settings of 030,
   * under `themeColor`, with null for a color that was removed. A value that is not a color, such as
   * one of a newer version, is ignored and never overwritten. A color applied from the store is not
   * written back.
   *
   * @param parts The colors, the settings and the names of the workspaces.
   */
  constructor(parts) {
    this.#parts = parts;
  }
  /**
   * Writes the next changes of the colors to the store.
   */
  start() {
    this.#stopListening = this.#parts.colors.onChange((event) => this.#changed(event));
  }
  /**
   * Stops listening to the colors.
   */
  stop() {
    this.#stopListening?.();
    this.#stopListening = null;
  }
  /**
   * @returns A promise that settles when the colors written so far reached the store; never rejects.
   */
  settled() {
    return this.#queue;
  }
  /**
   * Run after a sync pass: tries again the colors that had to wait, then gives each workspace the
   * color the store holds for it. Never throws.
   */
  async apply() {
    await this.#queue;
    try {
      for (const workspace of [...this.#later]) {
        await this.#write(workspace);
      }
      for (const workspace of this.#workspaces()) {
        await this.#applyTo(workspace);
      }
    } catch (error) {
      this.#warn(error);
    }
  }
  #workspaces() {
    const { names } = this.#parts;
    return [null, ...names.entries.filter(({ id, name }) => names.idOf(name) === id).map(({ id }) => id)];
  }
  #changed({ workspace, fromSync }) {
    if (!fromSync) {
      this.#later.add(workspace);
      this.#queue = this.#queue.then(() => this.#write(workspace));
    }
  }
  async #write(workspace) {
    const { colors, names, settings } = this.#parts;
    const area = names.nameOf(workspace);
    if (workspace !== null && area === null) {
      return;
    }
    const color = colors.get(workspace);
    try {
      if (ColorSync.#replaceable(await settings.get(area, COLOR_ENTRY))) {
        await settings.set(area, COLOR_ENTRY, color ?? null);
      }
      if (colors.get(workspace) === color) {
        this.#later.delete(workspace);
      }
    } catch (error) {
      this.#warn(error);
    }
  }
  async #applyTo(workspace) {
    const { colors, names, settings } = this.#parts;
    const stored = await settings.get(names.nameOf(workspace), COLOR_ENTRY);
    if (this.#later.has(workspace)) {
      return;
    }
    const current = colors.get(workspace);
    const color = SpaceColors.parse(stored);
    if (color !== null && JSON.stringify(color) !== JSON.stringify(current)) {
      await colors.set(workspace, color, { fromSync: true });
    } else if (stored === null && current !== void 0) {
      await colors.clear(workspace, { fromSync: true });
    }
  }
  static #replaceable(stored) {
    return stored === void 0 || stored === null || SpaceColors.parse(stored) !== null;
  }
  #warn(error) {
    if (!this.#warned) {
      this.#warned = true;
      this.#parts.logger.warn("the colors of the workspaces cannot be synced", error);
    }
  }
}
export {
  COLOR_ENTRY,
  ColorSync
};
