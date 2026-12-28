import type { Palette } from '../../../src/shared/look/Palettes.js';
import type { SpaceColor } from '../../../src/shared/look/SpaceColor.js';
import type { DomNode } from '../../core/dom.js';
import { LookBrowser, LookDocument } from '../../shared/look/fakes.js';

export const DARK_CLASS = 'theme-dark';
export const DARK_SELECTOR = `.${DARK_CLASS}`;

export const BLUE: SpaceColor = { v: 1, scheme: 'light', handles: [{ x: 0.6, y: 0 }], intensity: 80, grain: 0 };
export const PINK: SpaceColor = { v: 1, scheme: 'light', handles: [{ x: 0.9, y: 0 }], intensity: 100, grain: 40 };
export const LOOK: Palette = { name: 'look', space: '#d8b5dd', pill: '#ffffff', ink: '#212121' };

/** A node with the parts of an element that the panel and the fade use. */
export class ThemeNode extends LookBrowser {
  public finish: Array<() => void> = [];
  public animations: Array<{ frames: unknown; options: unknown }> = [];
  public captured: number[] = [];
  public disabled = false;
  public type = '';

  public matches(selector: string): boolean {
    return this.classList.contains(selector.slice(1));
  }

  public querySelectorAll(selector: string): DomNode[] {
    return this.descendants().filter((node) => [...node.attributes.keys()].some((name) => selector.includes(`[${name}]`)));
  }

  public animate(frames: unknown, options: unknown): { addEventListener: (type: string, listener: () => void) => void } {
    this.animations.push({ frames, options });
    return { addEventListener: (_type, listener): void => void this.finish.push(listener) };
  }

  public setPointerCapture(pointerId: number): void {
    this.captured.push(pointerId);
  }

  public contains(node: DomNode | null): boolean {
    return node !== null && (node === this || this.descendants().includes(node));
  }
}

/** A window whose nodes are `ThemeNode`, with the size and the motion setting of the system. */
export class ThemeDocument extends LookDocument {
  public reducedMotion = false;
  public override browser = new ThemeNode('div', this);
  public override browserElement: DomNode | null = this.browser;
  public override defaultView = {
    innerWidth: 1000,
    innerHeight: 800,
    matchMedia: (): { matches: boolean } => ({ matches: this.reducedMotion }),
  };

  public override createElement(tagName: string): ThemeNode {
    const node = new ThemeNode(tagName, this);
    this.created.push(node);
    return node;
  }
}

/** Frames that run when the test says so. */
export class Frames {
  public waiting: Array<() => void> = [];
  public timing = {
    schedule: (run: () => void): (() => void) => {
      this.waiting.push(run);
      return run;
    },
    cancel: (handle: unknown): void => void (this.waiting = this.waiting.filter((run) => run !== handle)),
  };

  public run(): void {
    const runs = this.waiting;
    this.waiting = [];
    runs.forEach((run) => run());
  }
}

/** Observers that report when the test says so. */
export class Observers {
  public callbacks = new Set<() => void>();
  #uninstall: () => void;

  constructor() {
    const { callbacks } = this;
    const globals = globalThis as unknown as Record<string, unknown>;
    globals['MutationObserver'] = class {
      #callback: () => void;

      constructor(callback: () => void) {
        this.#callback = callback;
      }

      public observe(): void {
        callbacks.add(this.#callback);
      }

      public disconnect(): void {
        callbacks.delete(this.#callback);
      }
    };
    this.#uninstall = (): void => void delete globals['MutationObserver'];
  }

  public report(): void {
    [...this.callbacks].forEach((callback) => callback());
  }

  public uninstall(): void {
    this.#uninstall();
  }
}
