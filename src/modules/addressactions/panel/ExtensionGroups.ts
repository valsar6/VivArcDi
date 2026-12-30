import type { InstalledExtension } from '../../../core/browser/BrowserExtensions.js';
import { ExtensionList } from '../ExtensionList.js';
import { panelButton } from './PanelMenu.js';
import { PANEL_TEXTS } from './PanelTexts.js';

export const EXTENSION_GRID_ATTRIBUTE = 'data-vivarcdi-extension-grid';
const FOLD_ATTRIBUTE = 'data-vivarcdi-extension-fold';
const EXPANDED_ATTRIBUTE = 'aria-expanded';

export interface ExtensionTile {
  extension: InstalledExtension;
  element: HTMLElement;
}

export class ExtensionGroups {
  public readonly fold: HTMLElement;
  #pinned: HTMLElement;
  #on: HTMLElement;
  #off: HTMLElement;
  #isPinned: (id: string) => boolean;

  /**
   * The three grids of tiles, pinned, on and off, the last one behind a button closed at first.
   *
   * @param document The document that creates them.
   * @param isPinned Whether an extension is pinned.
   * @param folded Called after the turned-off ones are shown or hidden.
   */
  constructor(document: Document, isPinned: (id: string) => boolean, folded: () => void) {
    this.#isPinned = isPinned;
    const grid = (name: string): HTMLElement => {
      const element = document.createElement('div');
      element.setAttribute(EXTENSION_GRID_ATTRIBUTE, name);
      return element;
    };
    this.#pinned = grid('pinned');
    this.#on = grid('on');
    this.#off = grid('off');
    this.#off.toggleAttribute('hidden', true);
    this.fold = panelButton(document, PANEL_TEXTS.turnedOff(0), () => {
      const open = !this.open;
      this.fold.setAttribute(EXPANDED_ATTRIBUTE, String(open));
      this.#off.toggleAttribute('hidden', !open);
      folded();
    });
    this.fold.setAttribute(FOLD_ATTRIBUTE, '');
    this.fold.setAttribute(EXPANDED_ATTRIBUTE, 'false');
    this.fold.toggleAttribute('hidden', true);
  }

  /** The nodes of the section, in order. */
  public get elements(): HTMLElement[] {
    return [this.#pinned, this.#on, this.fold, this.#off];
  }

  /** Whether the turned-off ones are shown. */
  public get open(): boolean {
    return this.fold.getAttribute(EXPANDED_ATTRIBUTE) === 'true';
  }

  /**
   * Puts each tile in its group, in the order given, and counts the turned-off ones.
   *
   * @param tiles The tiles in the order of the list.
   */
  public place(tiles: readonly ExtensionTile[]): void {
    const byId = new Map(tiles.map((tile) => [tile.extension.id, tile.element]));
    const groups = ExtensionList.groups(
      tiles.map(({ extension }) => extension),
      this.#isPinned,
    );
    const put = (grid: HTMLElement, list: readonly InstalledExtension[]): void => {
      grid.append(...list.flatMap(({ id }) => byId.get(id) ?? []));
      grid.toggleAttribute('data-vivarcdi-empty', list.length === 0);
    };
    put(this.#pinned, groups.pinned);
    put(this.#on, groups.on);
    put(this.#off, groups.off);
    const count = groups.off.length;
    this.fold.textContent = PANEL_TEXTS.turnedOff(count);
    this.fold.setAttribute('aria-label', PANEL_TEXTS.turnedOff(count));
    this.fold.toggleAttribute('hidden', count === 0);
  }
}
