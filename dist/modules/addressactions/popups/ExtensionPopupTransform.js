import { PopupPlacement } from "./PopupPlacement.js";
const PROPERTY = "translate";
class ExtensionPopupTransform {
  #node;
  #anchor;
  #window;
  #side;
  #placement;
  #found;
  constructor(dependencies) {
    this.#node = dependencies.node;
    this.#anchor = dependencies.anchor;
    this.#window = dependencies.window;
    this.#side = dependencies.side ?? "start";
    this.#placement = dependencies.placement ?? PopupPlacement;
    this.#found = this.#node?.style.getPropertyValue(PROPERTY) ?? "";
  }
  /**
   * Measures the node where Vivaldi put it and moves it under the anchor, by `translate` only.
   * Call it again after every rewrite of Vivaldi's position.
   */
  place() {
    const node = this.#liveNode();
    if (node === null) return;
    node.style.removeProperty(PROPERTY);
    const natural = node.getBoundingClientRect();
    const target = this.#placement.compute({
      anchor: this.#anchor(),
      size: { width: natural.width, height: natural.height },
      window: this.#window(),
      side: this.#side
    });
    node.style.setProperty(PROPERTY, `${target.left - natural.left}px ${target.top - natural.top}px`);
  }
  /** Puts back the `translate` the node had when this transform was created, or removes it, even on a detached node. */
  release() {
    const node = this.#node;
    if (node === null) return;
    if (this.#found === "") node.style.removeProperty(PROPERTY);
    else node.style.setProperty(PROPERTY, this.#found);
  }
  #liveNode() {
    return this.#node !== null && this.#node.isConnected ? this.#node : null;
  }
}
export {
  ExtensionPopupTransform
};
