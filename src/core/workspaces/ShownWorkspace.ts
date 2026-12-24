import type { ShapeBoard, ShapeProbe } from '../boot/ShapeGuards.js';
import type { SubtreeWatcher } from '../dom/KeptElement.js';
import { ReactFiber } from '../dom/ReactFiber.js';
import type { Fiber } from '../dom/ReactFiber.js';
import type { SelectorCatalog } from '../dom/SelectorCatalog.js';
import { FrameTask } from '../support/FrameTask.js';
import type { FrameTiming } from '../support/FrameTask.js';
import type { ShownReading, ShownSource } from './ActiveWorkspace.js';

export interface ShownWorkspaceOptions {
  /** Reports changes below a node, replaceable in tests. */
  watch?: SubtreeWatcher;
  /** Frame scheduling for the reads, replaceable in tests. */
  timing?: FrameTiming;
}

const PROPERTY = 'workspaceId';

const watchAll: SubtreeWatcher = (target, onChange) => {
  if (typeof MutationObserver === 'undefined') {
    return (): void => undefined;
  }
  const observer = new MutationObserver(onChange);
  observer.observe(target, { childList: true, subtree: true, characterData: true, attributes: true });
  return () => observer.disconnect();
};

export class ShownWorkspace implements ShownSource, ShapeProbe {
  public readonly name = 'shown-workspace';
  public readonly expects = 'a React state above the tab bar holding the shown workspace: without it the sidebar follows the active tab';
  #document: Document;
  #selectors: Pick<SelectorCatalog, 'get'>;
  #options: ShownWorkspaceOptions;

  /**
   * Reads the workspace Vivaldi shows from the React state of a component above the tab bar, found
   * by the name of its property because the name of the component changes between versions.
   *
   * @param document The document of Vivaldi's browser window.
   * @param selectors Selectors of the running Vivaldi.
   * @param options Replace the observer and the frames.
   */
  constructor(document: Document, selectors: Pick<SelectorCatalog, 'get'>, options: ShownWorkspaceOptions = {}) {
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
  public static of(document: Document, selectors: Pick<SelectorCatalog, 'get'>, shape: Pick<ShapeBoard, 'add'>): ShownWorkspace {
    const reader = new ShownWorkspace(document, selectors);
    shape.add(reader);
    return reader;
  }

  public read(): ShownReading {
    try {
      const fiber = this.#tabBarFiber();
      const state = fiber === null ? null : ShownWorkspace.#stateAbove(fiber);
      return state === null ? undefined : ShownWorkspace.#idOf(state[PROPERTY]);
    } catch {
      return undefined;
    }
  }

  public holds(): boolean {
    try {
      const fiber = this.#tabBarFiber();
      return fiber === null || ShownWorkspace.#stateAbove(fiber) !== null;
    } catch {
      return true;
    }
  }

  public follow(onChange: () => void): () => void {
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

  #tabBarFiber(): Fiber | null {
    const element = this.#document.querySelector(this.#selectors.get('tabBar'));
    return element === null ? null : ReactFiber.of(element);
  }

  #root(): Node {
    return this.#document.querySelector(this.#selectors.get('browser')) ?? this.#document.body;
  }

  static #stateAbove(start: Fiber): Record<string, unknown> | null {
    for (let fiber: Fiber | null | undefined = start; fiber; fiber = fiber.return) {
      const state = (fiber.stateNode as { state?: unknown } | null | undefined)?.state;
      if (typeof state === 'object' && state !== null && Object.hasOwn(state, PROPERTY)) {
        return state as Record<string, unknown>;
      }
    }
    return null;
  }

  static #idOf(value: unknown): ShownReading {
    if (value === undefined || value === null) {
      return null;
    }
    const id = (typeof value === 'number' && Number.isFinite(value)) || (typeof value === 'string' && value !== '');
    return id ? String(value) : undefined;
  }
}
