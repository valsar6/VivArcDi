import { watchSubtree } from "../../../core/dom/KeptElement.js";
import { FrameTask } from "../../../core/support/FrameTask.js";
import { AppearGate } from "./AppearGate.js";
import { PopupClosing } from "./PopupClosing.js";
import { PopupAnchorPress } from "./PopupAnchorPress.js";
import { markPlacement, POPUP_FLIP_ATTRIBUTE, POPUP_SIDE_ATTRIBUTE, POPUP_TALL_ATTRIBUTE } from "./PopupMarks.js";
import { PopupCloseButton } from "./PopupCloseButton.js";
import { PopupGiveUp } from "./PopupGiveUp.js";
import { PopupPageFocus } from "../../../shared/popups/PopupPageFocus.js";
import { followPlacement } from "./PopupWindowParts.js";
const POPUP_ATTRIBUTE = "data-vivarcdi-popup";
const POPUP_STATE_ATTRIBUTE = "data-vivarcdi-popup-state";
const FLAG_ATTRIBUTES = [POPUP_FLIP_ATTRIBUTE, POPUP_SIDE_ATTRIBUTE, POPUP_TALL_ATTRIBUTE];
const CLOSE_CONTROL_DEFAULT = true;
class PopupWindow {
  /**
   * A popup that Vivaldi shows, placed under its button. Subclasses say how to reveal, find, place and dismiss
   * the native popup; this class owns the lifecycle.
   *
   * @param dependencies The document, the root to watch, the mediator, the logger and the frame services.
   */
  constructor(dependencies) {
    this.dependencies = dependencies;
    this.#frame = new FrameTask(() => this.#guard(() => this.#replace()), dependencies.timing);
    this.#settle = new FrameTask(() => this.#settleOpen(), dependencies.timing);
    this.#giveUp = new PopupGiveUp(() => this.#expire(), dependencies.timers);
    this.#anchorPress = new PopupAnchorPress(dependencies.document, dependencies.timers);
    this.#gate = new AppearGate(dependencies.watchAttributes ?? watchSubtree(["class"]), dependencies.timers, dependencies.now);
    this.#closing = new PopupClosing(this.#gate, {
      isOpen: () => this.isOpen(),
      popup: () => this.#engaged?.node ?? null,
      dismiss: () => this.dismiss(),
      release: () => this.#release(),
      guard: (run) => this.#guard(run)
    });
  }
  dependencies;
  #frame;
  #settle;
  #anchor = null;
  #engaged = null;
  #stops = [];
  #closing;
  #closeButton = null;
  #giveUp;
  #anchorPress;
  #gate;
  /**
   * @returns Whether the window is open, even before the native popup has appeared.
   */
  isOpen() {
    return this.#anchor !== null;
  }
  /**
   * Closes the window when it is open, opens it otherwise; the click of a press that already closed it does
   * nothing.
   *
   * @param anchor The button that was clicked.
   */
  toggle(anchor) {
    const pressed = this.#anchorPress.consume();
    if (this.isOpen()) {
      this.close();
    } else if (!pressed) {
      this.open(anchor);
    }
  }
  /**
   * Opens the window: closes any other one, reveals the native popup and places it when it appears.
   *
   * @param anchor The button that was clicked.
   */
  open(anchor) {
    if (this.isOpen()) return;
    this.#guard(() => this.#begin(anchor));
  }
  /**
   * Asks Vivaldi to close its popup and releases everything the window added. While the native popup is still
   * appearing the closing is held and sent once, when the appearing ends or the limit has passed, unless the
   * popup has left by then.
   */
  close() {
    this.#closing.close();
  }
  /**
   * Closes the window and forgets it, at the stop of the module, without waiting for the popup to appear.
   */
  stop() {
    this.#anchorPress.consume();
    this.#closing.now();
  }
  get closeControl() {
    return CLOSE_CONTROL_DEFAULT;
  }
  releaseContent() {
  }
  missingNotice = null;
  #begin(anchor) {
    const { windows, document, root, watch = watchSubtree() } = this.dependencies;
    windows.claim(this);
    this.#anchor = anchor;
    this.#closeButton = this.closeControl ? new PopupCloseButton(document, root, () => this.close(), POPUP_STATE_ATTRIBUTE) : null;
    const pageFocus = new PopupPageFocus(
      document,
      (element) => this.#owns(element),
      () => this.#guard(() => this.onPageFocus()),
      this.dependencies.timers
    );
    document.addEventListener("pointerdown", this.#onPress, true);
    this.#stops.push(
      () => document.removeEventListener("pointerdown", this.#onPress, true),
      pageFocus.start(),
      watch(root, () => this.#guard(() => this.#sync()))
    );
    if (this.missingNotice !== null) this.#giveUp.start();
    this.reveal(anchor);
    this.#sync();
  }
  /**
   * Handles a page that takes the focus while the window is open; closes the window by default.
   */
  onPageFocus() {
    if (this.#engaged !== null) this.close();
  }
  #expire() {
    const text = this.missingNotice;
    this.close();
    if (text !== null) this.dependencies.notices?.show(text, "neutral");
  }
  #sync() {
    const anchor = this.#anchor;
    if (anchor === null) return;
    if (this.#engaged === null) {
      this.#engageFound(anchor);
    } else if (!this.#engaged.node.isConnected) {
      this.#release();
    }
  }
  #engageFound(anchor) {
    const node = this.find();
    if (node === null) return;
    this.#giveUp.cancel();
    const placer = this.createPlacer(node, anchor);
    const engaged = { node, placer, stops: [] };
    this.#engaged = engaged;
    this.#gate.found();
    node.setAttribute(POPUP_ATTRIBUTE, this.kind);
    node.setAttribute(POPUP_STATE_ATTRIBUTE, "entering");
    this.#placeAndMark(engaged);
    followPlacement(engaged, anchor, () => this.#frame.request(), this.dependencies);
    this.#settle.request();
  }
  #replace() {
    if (this.#engaged !== null) {
      this.#placeAndMark(this.#engaged);
    }
  }
  #settleOpen() {
    this.#engaged?.node.setAttribute(POPUP_STATE_ATTRIBUTE, "open");
    this.#closeButton?.settle();
  }
  #placeAndMark(engaged) {
    engaged.placer.place();
    this.#closeButton?.place(engaged.node.getBoundingClientRect());
    markPlacement(engaged.node, engaged.placer.flags?.(), this.dependencies.side());
  }
  #onPress = (event) => {
    if (!event.isTrusted) {
      return;
    }
    const target = event.target;
    const inside = (node) => node?.contains(target) === true;
    if (inside(this.#anchor)) {
      this.#anchorPress.remember();
    } else if (!inside(this.#engaged?.node)) {
      this.close();
    }
  };
  #owns(element) {
    return this.#anchor?.contains(element) === true || this.#engaged?.node.contains(element) === true;
  }
  #guard(run) {
    try {
      run();
    } catch (error) {
      this.dependencies.logger.error("the popup window failed, the native popup is left as it is", error);
      this.#release();
    }
  }
  #release() {
    if (this.#anchor === null) return;
    const engaged = this.#engaged;
    this.#anchor = null;
    this.#engaged = null;
    this.#frame.cancel();
    this.#settle.cancel();
    this.#giveUp.cancel();
    this.#gate.cancel();
    this.#closeButton?.remove();
    this.#closeButton = null;
    this.#stops.splice(0).forEach((stop) => stop());
    try {
      this.releaseContent();
    } catch (error) {
      this.dependencies.logger.error("the popup window could not release its content", error);
    }
    if (engaged !== null) {
      this.#undo(engaged);
    }
    this.dependencies.windows.free(this);
  }
  #undo(engaged) {
    engaged.stops.forEach((stop) => stop());
    try {
      engaged.placer.release();
    } catch (error) {
      this.dependencies.logger.error("the popup window could not release its placer", error);
    }
    engaged.node.removeAttribute(POPUP_ATTRIBUTE);
    engaged.node.removeAttribute(POPUP_STATE_ATTRIBUTE);
    FLAG_ATTRIBUTES.forEach((name) => engaged.node.removeAttribute(name));
  }
}
export {
  POPUP_ATTRIBUTE,
  POPUP_FLIP_ATTRIBUTE,
  POPUP_SIDE_ATTRIBUTE,
  POPUP_STATE_ATTRIBUTE,
  POPUP_TALL_ATTRIBUTE,
  PopupWindow
};
