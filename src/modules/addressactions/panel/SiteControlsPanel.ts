import type { PanelView } from '../popups/SiteControlsPopupWindow.js';
import { PanelKeys } from './PanelKeys.js';
import { PanelMenu } from './PanelMenu.js';
import { PANEL_TEXTS } from './PanelTexts.js';

const PANEL_ATTRIBUTE = 'data-vivarcdi-site-controls';
const SECTION_ATTRIBUTE = 'data-vivarcdi-section';
const TILES = 'button[data-vivarcdi-extension-tile], button[data-vivarcdi-extension-add]';

const SLOTS = [
  { key: 'pageActions', id: 'page-actions', heading: null },
  { key: 'extensions', id: 'extensions', heading: PANEL_TEXTS.extensions },
  { key: 'siteSettings', id: 'site-settings', heading: PANEL_TEXTS.siteSettings },
  { key: 'footer', id: 'footer', heading: null },
] as const;

/** What the panel of one opening offers to its sections. */
export interface PanelHost {
  readonly document: Document;
  /** The Site controls button. */
  readonly anchor: HTMLElement;
  /** The one inline menu of the panel. */
  readonly menu: PanelMenu;
  /** Closes the panel, leaving the focus alone. */
  close(): void;
  /** The active tab, read once per opening. */
  tab(): Promise<chrome.tabs.Tab | undefined>;
}

export interface PanelSection {
  /**
   * Builds the controls, the frame of them in the same task. The slot is the `section` element, which may
   * already hold its heading: append to it, do not empty it.
   */
  start(slot: HTMLElement): void;
  /** Releases what `start` added outside the slot, and drops the answers still on their way. */
  stop(): void;
}

export type PanelSectionFactory = (host: PanelHost) => PanelSection;

export interface PanelSectionFactories {
  pageActions: PanelSectionFactory;
  /** Null leaves the section out, as in a private window. */
  extensions: PanelSectionFactory | null;
  siteSettings: PanelSectionFactory;
  footer: PanelSectionFactory;
}

export interface SiteControlsPanelParts {
  document: Document;
  anchor: HTMLElement;
  close: () => void;
  activeTab: () => Promise<chrome.tabs.Tab | undefined>;
  sections: PanelSectionFactories;
}

interface Mounted {
  section: PanelSection;
  slot: HTMLElement;
}

export class SiteControlsPanel implements PanelView {
  public readonly element: HTMLElement;
  #menu: PanelMenu;
  #mounted: Mounted[] = [];
  #keys: PanelKeys | null = null;
  #tab: Promise<chrome.tabs.Tab | undefined> | null = null;

  /**
   * The root of the site controls panel and its sections, in order.
   *
   * @param parts The document, the button, how to close, how to read the tab and what fills each section.
   */
  constructor(parts: SiteControlsPanelParts) {
    this.#menu = new PanelMenu(parts.document);
    this.element = parts.document.createElement('div');
    this.element.setAttribute(PANEL_ATTRIBUTE, '');
    this.element.setAttribute('role', 'dialog');
    this.element.setAttribute('aria-label', PANEL_TEXTS.panel);
    this.element.setAttribute('tabindex', '-1');
    this.#build(parts, this.#host(parts));
  }

  /**
   * Starts every section in its slot.
   */
  public start(): void {
    this.#mounted.forEach(({ section, slot }) => section.start(slot));
    this.#keys?.start();
  }

  /**
   * Stops the sections, the menu and the arrow keys.
   */
  public stop(): void {
    this.#keys?.stop();
    this.#menu.close();
    this.#mounted.forEach(({ section }) => section.stop());
  }

  /**
   * Gives the focus to the first control, the first page action.
   */
  public focusFirst(): void {
    this.element.querySelector<HTMLElement>('button')?.focus();
  }

  /**
   * Gives the focus to the panel itself.
   */
  public focusPanel(): void {
    this.element.focus();
  }

  #host({ document, anchor, close, activeTab }: SiteControlsPanelParts): PanelHost {
    return { document, anchor, menu: this.#menu, close, tab: () => (this.#tab ??= activeTab()) };
  }

  #build({ document, sections }: SiteControlsPanelParts, host: PanelHost): void {
    for (const { key, id, heading } of SLOTS) {
      const factory = sections[key];
      if (factory === null) continue;
      const slot = this.#slot(document, id, heading);
      if (key === 'extensions') this.#keys = new PanelKeys(slot, TILES);
      this.#mounted.push({ section: factory(host), slot });
    }
  }

  #slot(document: Document, id: string, heading: string | null): HTMLElement {
    const slot = document.createElement('section');
    slot.setAttribute(SECTION_ATTRIBUTE, id);
    if (heading !== null) {
      const title = document.createElement('h2');
      title.textContent = heading;
      slot.append(title);
    }
    this.element.append(slot);
    return slot;
  }
}
