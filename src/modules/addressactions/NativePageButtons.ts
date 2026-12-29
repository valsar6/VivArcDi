import { watchSubtree } from '../../core/dom/KeptElement.js';
import type { SubtreeWatcher } from '../../core/dom/KeptElement.js';
import { FrameTask } from '../../core/support/FrameTask.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';

export const PAGE_BUTTONS_ATTRIBUTE = 'data-vivarcdi-page-buttons';
export const NATIVE_PAGE_BUTTON_ATTRIBUTE = 'data-vivarcdi-native-page-button';
export const NATIVE_PAGE_BUTTON_POPUP = `[${NATIVE_PAGE_BUTTON_ATTRIBUTE}] .button-popup`;

const TOOLBAR_CLASS = 'button-toolbar';
const TRANSLATE_CLASS_COUNT = 2;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface NativePageButtonsDependencies {
  document: Document;
  /** The `#browser` element, which carries the mark that lets the stylesheet hide the buttons. */
  root: Element;
  /** Selector of the items of the address field of the tab bar. */
  items: string;
  /** Reports changes below the root, replaceable in tests. */
  watch?: SubtreeWatcher;
  /** Frame scheduling for the checks, replaceable in tests. */
  timing?: FrameTiming;
  /** Called once when the set of marked items changes. */
  changed?: () => void;
}

function sameElements(first: ReadonlySet<Element>, second: ReadonlySet<Element>): boolean {
  return first.size === second.size && [...first].every((element) => second.has(element));
}

function isTranslateButton(element: Element): boolean {
  const classes = (element.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);
  return classes.length === TRANSLATE_CLASS_COUNT && classes.includes(TOOLBAR_CLASS) && classes.some((name) => UUID.test(name));
}

export class NativePageButtons {
  #dependencies: NativePageButtonsDependencies;
  #task: FrameTask;
  #unwatch: (() => void) | null = null;
  #marked = new Set<Element>();

  /**
   * Vivaldi draws the item as a `.button-toolbar` div whose inner button holds the click handlers.
   *
   * @param document The document of the window.
   * @returns The button of the marked Translate item, or null while it is not drawn.
   */
  public static find(document: Document): HTMLElement | null {
    const marked = document.querySelector<HTMLElement>(`[${NATIVE_PAGE_BUTTON_ATTRIBUTE}]`);
    return marked?.querySelector<HTMLElement>('button') ?? marked;
  }

  /**
   * Marks what the stylesheet hides of Vivaldi's page buttons in the address field of the tab bar. The
   * Translate button has no class of its own, so it is recognized by the shape of its classes and marked.
   *
   * @param dependencies The document, the root, the selector of the field items and the frame services.
   */
  constructor(dependencies: NativePageButtonsDependencies) {
    this.#dependencies = dependencies;
    this.#task = new FrameTask(() => this.#mark(), dependencies.timing);
  }

  /**
   * Marks the root and the Translate button, and follows what Vivaldi redraws, once per frame at most.
   */
  public start(): void {
    const { root, watch = watchSubtree() } = this.#dependencies;
    root.setAttribute(PAGE_BUTTONS_ATTRIBUTE, '');
    this.#mark();
    this.#unwatch ??= watch(root, () => this.#task.request());
  }

  /**
   * Stops following and removes every mark, so that Vivaldi's buttons show again.
   */
  public stop(): void {
    this.#unwatch?.();
    this.#unwatch = null;
    this.#task.cancel();
    this.#dependencies.root.removeAttribute(PAGE_BUTTONS_ATTRIBUTE);
    new Set([...this.#items(), ...this.#marked]).forEach((element) => element.removeAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE));
    this.#marked = new Set<Element>();
  }

  #mark(): void {
    const marked = new Set<Element>();
    this.#items().forEach((element) => {
      const translate = isTranslateButton(element);
      element.toggleAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE, translate);
      if (translate) marked.add(element);
    });
    const changed = !sameElements(this.#marked, marked);
    this.#marked.forEach((element) => {
      if (!marked.has(element)) element.removeAttribute(NATIVE_PAGE_BUTTON_ATTRIBUTE);
    });
    this.#marked = marked;
    if (changed) this.#dependencies.changed?.();
  }

  #items(): Element[] {
    return Array.from(this.#dependencies.document.querySelectorAll(this.#dependencies.items));
  }
}
