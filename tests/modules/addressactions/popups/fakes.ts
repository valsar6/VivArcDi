import type { Logger } from '../../../../src/core/support/Logger.js';
import { PopupWindow } from '../../../../src/modules/addressactions/popups/PopupWindow.js';
import type {
  Placer,
  PlacerFlags,
  PopupKind,
  PopupWindowDependencies,
} from '../../../../src/modules/addressactions/popups/PopupWindow.js';
import type { Side } from '../../../../src/modules/addressactions/popups/PopupPlacement.js';
import { PopupWindows } from '../../../../src/modules/addressactions/popups/PopupWindows.js';
import { FakeElement } from '../../peek/fakes.js';
import { FakeFrames, FakeResizes, FakeView, FakeWatch } from '../fakes.js';

export const PLACED_PROPERTY = 'translate';

export class PopupElement extends FakeElement {
  public override append(...nodes: FakeElement[]): void {
    super.append(...nodes);
  }

  public rect = { top: 100, right: 300, bottom: 200, left: 100 };
  public classList = {
    contains: (name: string): boolean => this.className.split(' ').includes(name),
    add: (name: string): void => {
      this.className = [...this.className.split(' ').filter(Boolean), name].join(' ');
    },
  };

  public getBoundingClientRect(): { top: number; right: number; bottom: number; left: number } {
    return this.rect;
  }

  public contains(target: unknown): boolean {
    return target === this || this.children.some((child) => (child as PopupElement).contains(target));
  }
}

export class PanelElement extends PopupElement {
  public override rect = { top: 0, right: 0, bottom: 0, left: 0, width: 0, height: 0 };
  public writes: Array<[string, string, string]> = [];
  public priorities = new Map<string, string>();
  public override style = {
    setProperty: (name: string, value: string, priority = ''): Map<string, string> => {
      this.writes.push([name, value, priority]);
      this.priorities.set(name, priority);
      return this.properties.set(name, value);
    },
    removeProperty: (name: string): boolean => {
      this.priorities.delete(name);
      return this.properties.delete(name);
    },
    getPropertyValue: (name: string): string => this.properties.get(name) ?? '',
    getPropertyPriority: (name: string): string => this.priorities.get(name) ?? '',
  };

  public override getBoundingClientRect(): typeof this.rect {
    return this.rect;
  }

  public setRect(left: number, top: number, width: number, height: number): void {
    this.rect = { left, top, right: left + width, bottom: top + height, width, height };
  }
}

export class PanelInput extends PanelElement {
  public focused = 0;
  public selected = 0;
  public blurred = 0;
  public onFocus: (() => void) | null = null;
  public focusOptions: FocusOptions | undefined;

  public override focus(options?: FocusOptions): void {
    this.focused += 1;
    this.focusOptions = options;
    this.onFocus?.();
  }

  public select(): void {
    this.selected += 1;
  }

  public blur(): void {
    this.blurred += 1;
  }
}

export class FakeDocument {
  public listeners = new Map<string, Set<(event: Event) => void>>();
  public defaultView = new FakeView();
  public body = new PopupElement('body');

  public createElement(tagName: string): PopupElement {
    return new PopupElement(tagName);
  }

  public addEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.set(type, (this.listeners.get(type) ?? new Set()).add(listener));
  }

  public removeEventListener(type: string, listener: (event: Event) => void): void {
    this.listeners.get(type)?.delete(listener);
  }

  public count(): number {
    return [...this.listeners.values()].reduce((sum, set) => sum + set.size, 0);
  }

  public press(target: unknown, isTrusted = true): void {
    this.fire('pointerdown', { target, isTrusted });
  }

  public fire(type: string, event: { target?: unknown; isTrusted: boolean }): void {
    [...(this.listeners.get(type) ?? [])].forEach((listener) => listener(event as unknown as Event));
  }
}

export class FakeLogger {
  public errors: unknown[][] = [];

  public error(...message: unknown[]): void {
    this.errors.push(message);
  }
}

export class FakePlacer implements Placer {
  public places = 0;
  public releases = 0;
  public throwOnPlace = false;
  public report: PlacerFlags = { flipped: false, tall: false };

  constructor(private readonly node: PopupElement) {}

  public flags(): PlacerFlags {
    return this.report;
  }

  public place(): void {
    this.places += 1;
    if (this.throwOnPlace) {
      throw new Error('place failed');
    }
    this.node.style.setProperty(PLACED_PROPERTY, '1px 2px');
  }

  public release(): void {
    this.releases += 1;
    this.node.style.removeProperty(PLACED_PROPERTY);
  }
}

export class FakeWindow extends PopupWindow {
  public revealed: HTMLElement[] = [];
  public dismissed = 0;
  public placer: FakePlacer | null = null;
  public throwOnReveal = false;
  public throwOnCreate = false;

  constructor(
    dependencies: PopupWindowDependencies,
    private readonly scene: PopupScene,
    private readonly name: PopupKind = 'site',
  ) {
    super(dependencies);
  }

  protected override get kind(): PopupKind {
    return this.name;
  }

  protected override reveal(anchor: HTMLElement): void {
    if (this.throwOnReveal) {
      throw new Error('reveal failed');
    }
    this.revealed.push(anchor);
  }

  protected override find(): HTMLElement | null {
    return this.scene.shown as unknown as HTMLElement | null;
  }

  protected override createPlacer(node: HTMLElement): Placer {
    if (this.throwOnCreate) {
      throw new Error('create failed');
    }
    this.placer = new FakePlacer(node as unknown as PopupElement);
    return this.placer;
  }

  protected override dismiss(): void {
    this.dismissed += 1;
  }
}

export class PopupScene {
  public document = new FakeDocument();
  public windows = new PopupWindows();
  public logger = new FakeLogger();
  public root = new PopupElement();
  public roots = new FakeWatch();
  public attributes = new FakeWatch();
  public resizes = new FakeResizes();
  public frames = new FakeFrames();
  public anchor = new PopupElement('button');
  public shown: PopupElement | null = null;
  public side: Side = 'start';

  public dependencies(): PopupWindowDependencies {
    return {
      document: this.document as unknown as Document,
      root: this.root as unknown as Element,
      windows: this.windows,
      logger: this.logger as unknown as Logger,
      side: () => this.side,
      watch: this.roots.watch,
      watchAttributes: this.attributes.watch,
      observeResize: this.resizes.observe,
      timing: this.frames.timing,
    };
  }

  public window(kind: PopupKind = 'site'): FakeWindow {
    return new FakeWindow(this.dependencies(), this, kind);
  }

  public show(classes: readonly string[] = []): PopupElement {
    this.shown = new PopupElement();
    classes.forEach((name) => this.shown?.classList.add(name));
    new PopupElement().append(this.shown);
    this.roots.change();
    return this.shown;
  }

  public hide(): void {
    this.shown?.remove();
    this.shown = null;
    this.roots.change();
  }

  public anchorHandle(): HTMLElement {
    return this.anchor as unknown as HTMLElement;
  }

  public listeners(): number {
    return this.document.count() + this.document.defaultView.count('resize') + this.roots.active + this.attributes.active + this.resizes.active;
  }
}
