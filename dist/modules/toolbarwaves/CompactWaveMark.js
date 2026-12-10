import { watchSubtree } from "../../core/dom/KeptElement.js";
import { FrameTask } from "../../core/support/FrameTask.js";
const WAVE_COMPACT_ATTRIBUTE = "data-vivarcdi-wave-compact";
const COMPACT_WAVE_SELECTORS = ["browser", "workspaceButton", "newTabButton"];
const BOTTOM_FOOTER = ":is([data-vivarcdi-archive-footer], [data-vivarcdi-library-footer])";
class CompactWaveMark {
  #deps;
  #task;
  #unwatch = null;
  /**
   * Marks the body while the bottom footer, the workspace button and the New Tab button are all in
   * the window: the state in which `compact-breaking-wave.css` puts the three on one row. The rule
   * itself checks that the Breaking wave is chosen.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
    this.#task = new FrameTask(() => this.sync(), dependencies.timing);
  }
  /**
   * Marks the body now and again whenever nodes are added or removed in the window.
   */
  start() {
    const root = this.#deps.document.querySelector(this.#deps.selectors.get("browser")) ?? this.#deps.document;
    this.#unwatch ??= (this.#deps.watch ?? watchSubtree())(root, () => this.#task.request());
    this.sync();
  }
  /**
   * Removes the mark and stops watching.
   */
  stop() {
    this.#unwatch?.();
    this.#unwatch = null;
    this.#task.cancel();
    this.#deps.document.body.toggleAttribute(WAVE_COMPACT_ATTRIBUTE, false);
  }
  /**
   * Sets the mark when the three parts are there and removes it otherwise.
   */
  sync() {
    const parts = [BOTTOM_FOOTER, this.#deps.selectors.get("workspaceButton"), this.#deps.selectors.get("newTabButton")];
    const compact = parts.every((selector) => this.#deps.document.querySelector(selector) !== null);
    this.#deps.document.body.toggleAttribute(WAVE_COMPACT_ATTRIBUTE, compact);
  }
}
export {
  COMPACT_WAVE_SELECTORS,
  CompactWaveMark,
  WAVE_COMPACT_ATTRIBUTE
};
