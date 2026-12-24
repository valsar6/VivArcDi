import { ReactFiber } from "../dom/ReactFiber.js";
import { FrameTask } from "../support/FrameTask.js";
const PROPERTY = "workspaceId";
const watchAll = (target, onChange) => {
  if (typeof MutationObserver === "undefined") {
    return () => void 0;
  }
  const observer = new MutationObserver(onChange);
  observer.observe(target, { childList: true, subtree: true, characterData: true, attributes: true });
  return () => observer.disconnect();
};
class ShownWorkspace {
  name = "shown-workspace";
  expects = "a React state above the tab bar holding the shown workspace: without it the sidebar follows the active tab";
  #document;
  #selectors;
  #options;
  /**
   * Reads the workspace Vivaldi shows from the React state of a component above the tab bar, found
   * by the name of its property because the name of the component changes between versions.
   *
   * @param document The document of Vivaldi's browser window.
   * @param selectors Selectors of the running Vivaldi.
   * @param options Replace the observer and the frames.
   */
  constructor(document, selectors, options = {}) {
    this.#document = document;
    this.#selectors = selectors;
    this.#options = options;
  }
  /**
   * @param document The document of Vivaldi's browser window.
   * @param selectors Selectors of the running Vivaldi.
   * @param shape Reports a Vivaldi without the state.
   * @returns The reader, registered as a shape check.
   */
  static of(document, selectors, shape) {
    const reader = new ShownWorkspace(document, selectors);
    shape.add(reader);
    return reader;
  }
  read() {
    try {
      const fiber = this.#tabBarFiber();
      const state = fiber === null ? null : ShownWorkspace.#stateAbove(fiber);
      return state === null ? void 0 : ShownWorkspace.#idOf(state[PROPERTY]);
    } catch {
      return void 0;
    }
  }
  holds() {
    try {
      const fiber = this.#tabBarFiber();
      return fiber === null || ShownWorkspace.#stateAbove(fiber) !== null;
    } catch {
      return true;
    }
  }
  follow(onChange) {
    let seen = this.read();
    const task = new FrameTask(() => {
      const reading = this.read();
      if (reading !== seen) {
        seen = reading;
        onChange();
      }
    }, this.#options.timing);
    const unwatch = (this.#options.watch ?? watchAll)(this.#root(), () => task.request());
    return () => {
      task.cancel();
      unwatch();
    };
  }
  #tabBarFiber() {
    const element = this.#document.querySelector(this.#selectors.get("tabBar"));
    return element === null ? null : ReactFiber.of(element);
  }
  #root() {
    return this.#document.querySelector(this.#selectors.get("browser")) ?? this.#document.body;
  }
  static #stateAbove(start) {
    for (let fiber = start; fiber; fiber = fiber.return) {
      const state = fiber.stateNode?.state;
      if (typeof state === "object" && state !== null && Object.hasOwn(state, PROPERTY)) {
        return state;
      }
    }
    return null;
  }
  static #idOf(value) {
    if (value === void 0 || value === null) {
      return null;
    }
    const id = typeof value === "number" && Number.isFinite(value) || typeof value === "string" && value !== "";
    return id ? String(value) : void 0;
  }
}
export {
  ShownWorkspace
};
