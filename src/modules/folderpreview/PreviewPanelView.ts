import { ChartMark } from '../../shared/icons/ChartMark.js';
import { LinkIcon } from '../../shared/links/LinkIcon.js';
import { BesideTabBar } from '../../shared/panels/BesideTabBar.js';
import type { PanelPlacement } from '../../shared/panels/BesideTabBar.js';
import { RelativeTime } from './RelativeTime.js';
import type { PreviewSession } from './PreviewSession.js';
import type { PreviewTexts } from './PreviewText.js';
import type { PreviewRow } from './PreviewRows.js';

export interface PanelHandlers {
  onActivate: (row: PreviewRow) => void;
  onClose: () => void;
}

export interface PanelContent {
  title: string;
  session: PreviewSession;
  texts: PreviewTexts;
  locale: string;
  now: Date;
}

const ROW_LIMIT = 100;
const ICON_CLASS = 'vivarcdi-preview-icon';
const LETTER_CLASS = 'vivarcdi-preview-icon vivarcdi-preview-letter';

export class PreviewPanelView {
  #document: Document;
  #parent: HTMLElement;
  #handlers: PanelHandlers;
  #panel: HTMLElement | null = null;
  #list: HTMLElement | null = null;
  #content: PanelContent | null = null;

  /**
   * The panel of a folder: a search field and one row per link with the time since it was last
   * opened. Key presses in the field stop here, so Vivaldi's shortcuts do not see them.
   *
   * @param document The browser window document.
   * @param parent The element the panel is added to.
   * @param handlers What a chosen row and a close request do.
   */
  constructor(document: Document, parent: HTMLElement, handlers: PanelHandlers) {
    this.#document = document;
    this.#parent = parent;
    this.#handlers = handlers;
  }

  /**
   * @returns Whether the panel is on screen.
   */
  public get isOpen(): boolean {
    return this.#panel !== null;
  }

  /**
   * Shows the panel for a folder, replacing any panel already open, and focuses its search field.
   *
   * @param content What to show.
   * @param placement Where the folder row and the tab bar are.
   */
  public open(content: PanelContent, placement: PanelPlacement): void {
    this.close();
    this.#content = content;
    const panel = this.#document.createElement('div');
    panel.setAttribute('data-vivarcdi-preview', '');
    panel.setAttribute('role', 'dialog');
    const input = this.#document.createElement('input');
    input.setAttribute('type', 'search');
    input.setAttribute('placeholder', content.texts.search(content.title));
    input.addEventListener('input', () => {
      content.session.setQuery(input.value);
      this.#render();
    });
    this.#list = this.#document.createElement('div');
    this.#list.addEventListener('click', (event) => this.#click(event));
    this.#list.addEventListener('error', (event) => LinkIcon.fallback(event, LETTER_CLASS), true);
    panel.addEventListener('keydown', (event) => this.#key(event));
    panel.append(input, this.#list);
    this.#parent.append(panel);
    this.#panel = panel;
    this.#render();
    BesideTabBar.place(panel, placement);
    input.focus();
  }

  /**
   * Removes the panel, if any.
   */
  public close(): void {
    this.#panel?.remove();
    this.#panel = null;
    this.#list = null;
    this.#content = null;
  }

  #render(): void {
    const content = this.#content;
    if (content === null || this.#list === null) {
      return;
    }
    const { rows, highlighted } = content.session;
    const shown = rows.slice(0, ROW_LIMIT);
    const withTime = shown.some((row) => row.openedAt !== null);
    const elements = shown.map((row, position) => this.#row(row, position === highlighted, withTime, content));
    if (elements.length === 0) {
      elements.push(this.#empty(content.texts.empty));
    }
    this.#list.replaceChildren(...elements);
    this.#list.querySelector('[data-vivarcdi-highlight]')?.scrollIntoView?.({ block: 'nearest' });
  }

  #row(row: PreviewRow, highlighted: boolean, withTime: boolean, { texts, locale, now }: PanelContent): HTMLElement {
    const element = this.#document.createElement('div');
    element.setAttribute('role', 'option');
    element.setAttribute('data-vivarcdi-preview-link', row.link.id);
    element.toggleAttribute('data-vivarcdi-highlight', highlighted);
    const title = this.#document.createElement('span');
    title.className = 'vivarcdi-preview-title';
    title.textContent = row.link.title;
    const text = this.#document.createElement('span');
    text.className = 'vivarcdi-preview-text';
    text.append(title);
    if (withTime || row.openedAt !== null) {
      const time = this.#document.createElement('span');
      time.className = 'vivarcdi-preview-time';
      time.textContent = row.openedAt === null ? texts.never : RelativeTime.format(row.openedAt, now, locale);
      text.append(time);
    }
    element.append(LinkIcon.create(this.#document, row.link, ICON_CLASS), text);
    return element;
  }

  #empty(message: string): HTMLElement {
    const empty = this.#document.createElement('div');
    empty.className = 'vivarcdi-preview-empty';
    const text = this.#document.createElement('span');
    text.textContent = message;
    empty.append(ChartMark.spyglass(this.#document), text);
    return empty;
  }

  #click(event: Event): void {
    const id = (event.target as HTMLElement | null)?.closest('[data-vivarcdi-preview-link]')?.getAttribute('data-vivarcdi-preview-link');
    const row = this.#content?.session.rows.find(({ link }) => link.id === id);
    if (row !== undefined) {
      this.#handlers.onActivate(row);
    }
  }

  #key(event: KeyboardEvent): void {
    event.stopPropagation();
    const session = this.#content?.session;
    if (session === undefined) {
      return;
    }
    const steps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1 };
    if (event.key in steps) {
      event.preventDefault();
      session.move(steps[event.key] ?? 0);
      this.#render();
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const row = session.activate();
      if (row !== null) {
        this.#handlers.onActivate(row);
      }
    } else if (event.key === 'Escape') {
      event.preventDefault();
      this.#handlers.onClose();
    }
  }
}
