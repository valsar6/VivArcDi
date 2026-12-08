import { watchSubtree } from '../../core/dom/KeptElement.js';
import type { SubtreeWatcher } from '../../core/dom/KeptElement.js';
import { FrameTask } from '../../core/support/FrameTask.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';

export interface NewTabFocusDependencies {
  readonly document: Document;
  /** Selector of Vivaldi's `NewTab` button in the tab bar. */
  readonly selector: string;
  /** The element below which Vivaldi redraws the button, such as `#browser`. */
  readonly root: Node;
  /** Watches the root, replaceable in tests. */
  readonly watch?: SubtreeWatcher;
  /** Frame scheduling for the checks, replaceable in tests. */
  readonly timing?: FrameTiming;
}

const TABINDEX = 'tabindex';
const REACHABLE = '0';

export class NewTabFocus {
  #deps: NewTabFocusDependencies;
  #task: FrameTask;
  #unwatch: (() => void) | null = null;
  #before = new WeakMap<Element, string | null>();

  /**
   * Makes Vivaldi's `NewTab` button in the tab bar reachable with Tab, which Vivaldi does not: the
   * button gets `tabindex="0"` now and again when Vivaldi replaces it or rewrites the attribute,
   * and gets its own value back when the module stops.
   *
   * @param dependencies The document, Vivaldi's button, the watched root and the test seams.
   */
  constructor(dependencies: NewTabFocusDependencies) {
    this.#deps = dependencies;
    this.#task = new FrameTask(() => this.#sync(), dependencies.timing);
  }

  /**
   * Sets the attribute now and starts watching for Vivaldi's redraws.
   */
  public start(): void {
    this.#sync();
    const watch = this.#deps.watch ?? watchSubtree([TABINDEX]);
    this.#unwatch ??= watch(this.#deps.root, () => this.#task.request());
  }

  /**
   * Stops watching and gives every button its value back.
   */
  public stop(): void {
    this.#unwatch?.();
    this.#unwatch = null;
    this.#task.cancel();
    this.#matches().forEach((button) => this.#restore(button));
  }

  #sync(): void {
    this.#matches().forEach((button) => {
      if (button.getAttribute(TABINDEX) === REACHABLE) {
        return;
      }
      if (!this.#before.has(button)) {
        this.#before.set(button, button.getAttribute(TABINDEX));
      }
      button.setAttribute(TABINDEX, REACHABLE);
    });
  }

  #restore(button: Element): void {
    const value = this.#before.get(button);
    if (value === undefined) {
      return;
    }
    if (value === null) {
      button.removeAttribute(TABINDEX);
      return;
    }
    button.setAttribute(TABINDEX, value);
  }

  #matches(): Element[] {
    return [...this.#deps.document.querySelectorAll(this.#deps.selector)];
  }
}
