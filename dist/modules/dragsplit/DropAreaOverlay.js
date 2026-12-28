import { FrameTask } from "../../core/support/FrameTask.js";
import { PageEdges } from "./PageEdges.js";
const OVERLAY_MARK = "data-vivarcdi-drop-overlay";
const AREA_MARK = "data-vivarcdi-drop-area";
const SHARE_PROPERTY = "--vivarcdi-drop-share";
const sameBox = (a, b) => a !== null && a.left === b.left && a.top === b.top && a.width === b.width && a.height === b.height;
class DropAreaOverlay {
  #deps;
  #frame;
  #overlay = null;
  #area = null;
  #focused = null;
  #box = null;
  #pointer = null;
  #shown = null;
  #allowed = [];
  #cancelled = false;
  #onKey = (event) => {
    if (event.key === "Escape") {
      this.#cancel();
    }
  };
  #onBlur = () => this.#cancel();
  #onMove = (event) => {
    const { buttons, clientX, clientY } = event;
    if (buttons === 0) {
      this.#cancel();
      return;
    }
    this.move({ x: clientX, y: clientY });
  };
  /**
   * The area that shows where a dragged link or tile would go: one transparent element over the page area, made at
   * `start` and gone at `end`. Nothing exists before `start`.
   *
   * @param dependencies Everything the overlay collaborates with.
   */
  constructor(dependencies) {
    this.#deps = dependencies;
    this.#frame = new FrameTask(() => this.#refresh(), dependencies.timing);
  }
  /**
   * @returns Whether the drag was cancelled; nothing is drawn after that.
   */
  get cancelled() {
    return this.#cancelled;
  }
  /**
   * Puts the overlay over the page area and starts listening for Escape, blur and a lost `mouseup`.
   * The overlay takes the focus: while a web page has it, Vivaldi's window never receives the Escape key.
   * Does nothing after a cancel or when it is already started.
   */
  start() {
    if (this.#overlay !== null || this.#cancelled) {
      return;
    }
    const { document, container, view } = this.#deps;
    const overlay = document.createElement("div");
    const area = document.createElement("div");
    overlay.setAttribute(OVERLAY_MARK, "");
    area.setAttribute(AREA_MARK, "");
    area.toggleAttribute("hidden", true);
    overlay.setAttribute("tabindex", "-1");
    overlay.append(area);
    container.append(overlay);
    this.#focused = document.activeElement;
    overlay.focus({ preventScroll: true });
    overlay.addEventListener("mousemove", this.#onMove);
    document.addEventListener("keydown", this.#onKey, true);
    view.addEventListener("blur", this.#onBlur);
    this.#overlay = overlay;
    this.#area = area;
    this.#place(overlay);
  }
  /**
   * Tells the overlay where the area may go, once the state of the window is known. Until then the overlay
   * covers the page and draws nothing. Does nothing when the overlay is not on screen.
   *
   * @param allowed Edges the area may take.
   * @param pages Number of pages on screen; the area takes the share `1 / (pages + 1)`.
   */
  arm(allowed, pages) {
    if (this.#overlay === null) {
      return;
    }
    this.#allowed = allowed;
    this.#overlay.style.setProperty(SHARE_PROPERTY, String(1 / (pages + 1)));
    if (this.#pointer !== null) {
      this.#frame.request();
    }
  }
  /**
   * Stores the pointer; the area follows on the next frame.
   *
   * @param point Pointer position in window coordinates.
   */
  move(point) {
    if (this.#overlay === null) {
      return;
    }
    this.#pointer = point;
    this.#frame.request();
  }
  /**
   * @returns The edge for the latest pointer, drawn now, also when a frame is still waiting; null without one.
   */
  edge() {
    if (this.#overlay === null) {
      return null;
    }
    this.#frame.cancel();
    return this.#refresh();
  }
  /**
   * Removes the overlay and every listener, and gives the focus back to the element that had it, unless
   * something else took it in the meantime. Safe to call more than once.
   */
  end() {
    this.#frame.cancel();
    const { document, view } = this.#deps;
    this.#overlay?.removeEventListener("mousemove", this.#onMove);
    document.removeEventListener("keydown", this.#onKey, true);
    view.removeEventListener("blur", this.#onBlur);
    const focused = this.#overlay !== null && document.activeElement === this.#overlay ? this.#focused : null;
    this.#overlay?.remove();
    focused?.focus({ preventScroll: true });
    this.#focused = null;
    this.#overlay = null;
    this.#area = null;
    this.#pointer = null;
    this.#shown = null;
    this.#allowed = [];
    this.#box = null;
  }
  #cancel() {
    if (this.#cancelled) {
      return;
    }
    this.#cancelled = true;
    this.end();
    this.#deps.onCancel();
  }
  #refresh() {
    const overlay = this.#overlay;
    const area = this.#area;
    if (overlay === null || area === null) {
      return null;
    }
    const box = this.#place(overlay);
    const edge = this.#pointer === null ? null : PageEdges.closest(this.#pointer, box, this.#allowed);
    if (edge !== this.#shown) {
      this.#shown = edge;
      this.#draw(area, edge);
    }
    return edge;
  }
  #draw(area, edge) {
    if (edge === null) {
      area.toggleAttribute("hidden", true);
      area.removeAttribute("data-edge");
      return;
    }
    area.setAttribute("data-edge", edge);
    area.toggleAttribute("hidden", false);
  }
  #place(overlay) {
    const { left, top, width, height } = this.#deps.container.getBoundingClientRect();
    const box = { left, top, width, height };
    if (!sameBox(this.#box, box)) {
      this.#box = box;
      ["left", "top", "width", "height"].forEach((name) => overlay.style.setProperty(name, `${box[name]}px`));
    }
    return box;
  }
}
export {
  AREA_MARK,
  DropAreaOverlay,
  OVERLAY_MARK,
  SHARE_PROPERTY
};
