import type { BrowserExtensions, InstalledExtension } from '../../../core/browser/BrowserExtensions.js';
import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import { ExtensionIcon } from '../ExtensionIcon.js';
import type { ExtensionIconSource } from '../ExtensionIcon.js';
import { ExtensionList } from '../ExtensionList.js';
import { ExtensionMenuItems } from './ExtensionMenuItems.js';
import type { ExtensionMenuParts } from './ExtensionMenuItems.js';
import { PanelIcons } from './PanelIcons.js';
import { panelButton } from './PanelMenu.js';
import { PANEL_LOGS, PANEL_TEXTS } from './PanelTexts.js';
import type { PanelHost, PanelSection } from './SiteControlsPanel.js';

export const EXTENSION_GRID_ATTRIBUTE = 'data-vivarcdi-extension-grid';
const TILE_ATTRIBUTE = 'data-vivarcdi-extension-tile';
const ADD_ATTRIBUTE = 'data-vivarcdi-extension-add';
const ID_ATTRIBUTE = 'data-extension-id';
const PINNED_ATTRIBUTE = 'data-vivarcdi-pinned';
const OFF_ATTRIBUTE = 'data-vivarcdi-off';
const EXPANDED_ATTRIBUTE = 'aria-expanded';
const ICON_SIZE = 24;
const EXTENSIONS_PAGE = 'vivaldi://extensions';

export interface ExtensionGridParts extends Omit<ExtensionMenuParts, 'extensions'> {
  extensions: ExtensionMenuParts['extensions'] & Pick<BrowserExtensions, 'installed' | 'toolbarExtensions'>;
  tabs: Pick<BrowserTabs, 'create'>;
  /** The id of the extension that hosts VivArcDi, which gets no tile. */
  ownId: string;
  /** Runs the action of an extension, its popup under the anchor; the panel is closed by then. */
  run: (extension: InstalledExtension, anchor: HTMLElement) => void;
}

export class ExtensionGrid implements PanelSection {
  #host: PanelHost;
  #parts: ExtensionGridParts;
  #items: ExtensionMenuItems;
  #stopped = false;

  /**
   * The extensions section of the panel: the button that adds some beside the title, then a tile per
   * installed extension.
   * A click runs the extension; a right click, or a click on one that is off, opens its menu under the grid.
   *
   * @param host The panel of this opening.
   * @param parts The extensions, the pins and what the tiles and their menus do.
   */
  constructor(host: PanelHost, parts: ExtensionGridParts) {
    this.#host = host;
    this.#parts = parts;
    this.#items = new ExtensionMenuItems(parts);
  }

  /**
   * Draws the add button and the empty grid at once, and the extensions when they are read.
   *
   * @param slot The section of the panel.
   */
  public start(slot: HTMLElement): void {
    const grid = this.#host.document.createElement('div');
    grid.setAttribute(EXTENSION_GRID_ATTRIBUTE, '');
    slot.append(this.#addButton(), grid);
    void this.#fill(slot, grid);
  }

  /**
   * Drops the answers still on their way.
   */
  public stop(): void {
    this.#stopped = true;
  }

  async #fill(slot: HTMLElement, grid: HTMLElement): Promise<void> {
    const { extensions, ownId, logger } = this.#parts;
    try {
      const [installed, toolbar] = await Promise.all([extensions.installed(), extensions.toolbarExtensions()]);
      if (this.#stopped) return;
      const icons = new Map(toolbar.map(({ id, badgeIcon = '' }) => [id, badgeIcon]));
      const tiles = ExtensionList.of(installed, toolbar, ownId).map((extension) =>
        this.#tile(slot, extension, icons.get(extension.id) ?? ''),
      );
      grid.append(...tiles);
    } catch (error) {
      logger.error(PANEL_LOGS.extensionsUnread, error);
    }
  }

  #tile(slot: HTMLElement, extension: InstalledExtension, badgeIcon: string): HTMLElement {
    const { document, menu } = this.#host;
    const request = (): Parameters<typeof menu.show>[0] => ({
      kind: 'extension',
      title: extension.name,
      opener: tile,
      within: slot,
      items: this.#items.of(extension, redraw),
    });
    const redraw = (): void => {
      if (this.#stopped) return;
      this.#mark(tile, extension);
      if (tile.getAttribute(EXPANDED_ATTRIBUTE) === 'true') menu.show(request());
    };
    const tile: HTMLElement = panelButton(document, extension.name, () => {
      if (extension.enabled) this.#run(extension);
      else menu.toggle(request());
    });
    tile.addEventListener('contextmenu', (event) => {
      event.preventDefault();
      event.stopPropagation();
      menu.toggle(request());
    });
    tile.setAttribute(TILE_ATTRIBUTE, '');
    tile.setAttribute(ID_ATTRIBUTE, extension.id);
    tile.setAttribute('title', extension.name);
    tile.setAttribute(EXPANDED_ATTRIBUTE, 'false');
    this.#drawIcon(tile, { ...extension, badgeIcon });
    this.#mark(tile, extension);
    return tile;
  }

  #run(extension: InstalledExtension): void {
    this.#host.close();
    this.#parts.run(extension, this.#host.anchor);
  }

  #drawIcon(tile: HTMLElement, extension: ExtensionIconSource): void {
    if (!ExtensionIcon.exists(extension)) {
      tile.innerHTML = ExtensionIcon.island(ICON_SIZE);
      return;
    }
    const icon = this.#host.document.createElement('img');
    icon.setAttribute('src', ExtensionIcon.url(extension, ICON_SIZE));
    icon.setAttribute('srcset', ExtensionIcon.srcset(extension, ICON_SIZE));
    icon.setAttribute('alt', '');
    icon.setAttribute('draggable', 'false');
    tile.append(icon);
  }

  #mark(tile: HTMLElement, { id, enabled }: InstalledExtension): void {
    tile.toggleAttribute(PINNED_ATTRIBUTE, this.#parts.pinned.has(id));
    tile.toggleAttribute(OFF_ATTRIBUTE, !enabled);
  }

  #addButton(): HTMLElement {
    const add = panelButton(this.#host.document, PANEL_TEXTS.addExtensions, () => void this.#openExtensionsPage());
    add.setAttribute(ADD_ATTRIBUTE, '');
    add.setAttribute('title', PANEL_TEXTS.addExtensions);
    add.innerHTML = PanelIcons.add;
    return add;
  }

  async #openExtensionsPage(): Promise<void> {
    try {
      await this.#parts.tabs.create({ url: EXTENSIONS_PAGE });
    } catch (error) {
      this.#parts.logger.error('could not open the extensions page', error);
    }
  }
}
