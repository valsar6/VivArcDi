import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import type { Logger } from '../../../src/core/support/Logger.js';
import type { Timers } from '../../../src/core/support/Timers.js';
import { SingleColumn } from '../../../src/modules/singlecolumn/SingleColumn.js';
import { asDocument, DomDocument, DomNode } from '../../core/dom.js';
import { immediateFrames } from '../folders/fakes.js';

export const SELECTOR_VALUES: Readonly<Record<string, string>> = {
  browser: '#browser',
  tabsContainer: '#tabs-container',
  panelAddButton: 'add',
  panelAddressField: 'address',
  panelAddSubmit: 'submit',
  webPanelButton: 'web',
  panelSwitchButton: 'switch',
  activePanelButton: 'active',
};

export const BUILT_IN = ['PanelBookmarks', 'PanelDownloads', 'PanelHistory', 'PanelNotes', 'PanelTranslate', 'PanelWindow', 'PanelReadingList'];

export class MenuNode extends DomNode {
  public get lastElementChild(): DomNode | null {
    return this.children.at(-1) ?? null;
  }

  public contains(node: unknown): boolean {
    return node === this || this.descendants().includes(node as DomNode);
  }

  public override focus(options?: FocusOptions): void {
    this.focusOptions = options;
    (this.ownerDocument as MenuDocument).activeElement = this;
  }

  public override querySelector(selector = ''): DomNode | null {
    return this.querySelectorAll(selector)[0] ?? null;
  }

  public querySelectorAll(selector: string): DomNode[] {
    if (selector === 'span.button-icon > svg' || selector === 'img.button-icon.favicon') {
      const inner = selector.startsWith('span') ? 'SVG' : 'IMG';
      return this.descendants()
        .filter((node) => node.tagName === 'SPAN' && node.className === 'button-icon')
        .flatMap((node) => node.children.filter((child) => child.tagName === inner));
    }
    return this.descendants().filter((node) => node.tagName === selector.toUpperCase());
  }

  public cloneNode(): MenuNode {
    const copy = new MenuNode(this.tagName, this.ownerDocument);
    this.attributes.forEach((value, name) => copy.setAttribute(name, value));
    return copy;
  }
}

export class PanelButton extends MenuNode {
  public open = false;
  public presses = 0;

  public matches(selector: string): boolean {
    return selector === 'active' && this.open;
  }

  public dispatchEvent(event: Event): boolean {
    if (event.type === 'click') {
      this.presses += 1;
      this.open = !this.open;
    }
    return true;
  }
}

export class MenuDocument extends DomDocument {
  public activeElement: DomNode | null = null;
  public readonly browser = new MenuNode('div', this);
  public readonly container = new MenuNode('div', this);
  public bar: PanelButton[] = [];

  public blurListeners: Array<() => void> = [];

  constructor() {
    super();
    this.browser.append(this.container);
    const view = {
      innerWidth: 1000,
      innerHeight: 800,
      addEventListener: (type: string, listener: () => void): void => {
        if (type === 'blur') {
          this.blurListeners.push(listener);
        }
      },
      removeEventListener: (_type: string, listener: () => void): void => {
        this.blurListeners = this.blurListeners.filter((candidate) => candidate !== listener);
      },
    };
    this.defaultView = view;
  }

  public override createElement(tagName: string): MenuNode {
    const node = new MenuNode(tagName, this);
    this.created.push(node);
    return node;
  }

  public createElementNS(_namespace: string, tagName: string): MenuNode {
    return this.createElement(tagName);
  }

  public override querySelector(selector = ''): DomNode | null {
    const known: Record<string, DomNode> = { '#browser': this.browser, '#tabs-container': this.container };
    return known[selector] ?? null;
  }

  public querySelectorAll(selector: string): PanelButton[] {
    if (selector === 'web') {
      return this.bar.filter((button) => button.getAttribute('data-name')?.startsWith('WEBPANEL_') === true);
    }
    return selector === 'switch' ? this.bar : [];
  }

  public panelButton(name: string, label?: string, iconTag?: string): PanelButton {
    const button = new PanelButton('button', this);
    button.setAttribute('data-name', name);
    if (label !== undefined) {
      button.setAttribute('aria-label', label);
      button.setAttribute('title', `${label}\nhttps://example.com/`);
    }
    if (iconTag !== undefined) {
      const holder = this.createElement('span');
      holder.className = 'button-icon';
      const icon = this.createElement(iconTag);
      if (iconTag === 'img') {
        icon.className = 'favicon';
      }
      icon.setAttribute('data-of', name);
      holder.append(icon);
      button.append(holder);
    }
    this.bar.push(button);
    return button;
  }

  public menu(kind = 'library'): DomNode | undefined {
    return this.browser.children.find((child) => child.getAttribute('data-vivarcdi-bottom-menu') === kind);
  }

  public withoutWebPanels(): void {
    this.bar = this.bar.filter((button) => button.getAttribute('data-name')?.startsWith('WEBPANEL_') !== true);
  }
}

export const noTimers: Timers = { set: () => 1, clear: () => undefined };

export const recordingLogger = (warnings: string[]): Logger =>
  ({ info: (): void => undefined, warn: (message: string): void => void warnings.push(message), error: (): void => undefined }) as unknown as Logger;

export function context(document: MenuDocument, warnings: string[] = [], selectors = SELECTOR_VALUES): ModuleContext {
  return {
    document: asDocument(document),
    selectors: new SelectorCatalog({ ...selectors }, 'test'),
    logger: recordingLogger(warnings),
    options: SingleColumn.options.defaults,
  } as unknown as ModuleContext;
}

export function withObserver(): () => void {
  const original = globalThis.MutationObserver;
  globalThis.MutationObserver = class {
    public observe(): void {}
    public disconnect(): void {}
  } as unknown as typeof MutationObserver;
  return () => {
    globalThis.MutationObserver = original;
  };
}

export function startColumn(document: MenuDocument, warnings: string[] = []): SingleColumn {
  const module = new SingleColumn({ frames: immediateFrames, timers: noTimers });
  module.start(context(document, warnings));
  return module;
}

export const libraryButton = (document: MenuDocument): DomNode => {
  const button = document.container.descendants().find((node) => node.hasAttribute('data-vivarcdi-library'));
  if (button === undefined) {
    throw new Error('no library button');
  }
  return button;
};

export const itemsOf = (menu: DomNode | undefined): DomNode[] => (menu?.descendants() ?? []).filter((node) => node.hasAttribute('data-vivarcdi-menu-item'));

export const itemOf = (document: MenuDocument, id: string): DomNode => {
  const item = itemsOf(document.menu()).find((node) => node.getAttribute('data-vivarcdi-menu-item') === id);
  if (item === undefined) {
    throw new Error(`no item ${id}`);
  }
  return item;
};
