import type { BrowserExtensions, InstalledExtension } from '../../../core/browser/BrowserExtensions.js';
import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import { ExtensionIcon } from '../ExtensionIcon.js';
import type { ExtensionIconSource } from '../ExtensionIcon.js';
import { ExtensionList } from '../ExtensionList.js';
import { ExtensionMenuItems } from './ExtensionMenuItems.js';
import type { ExtensionMenuParts } from './ExtensionMenuItems.js';
import { EXTENSION_GRID_ATTRIBUTE, ExtensionGroups } from './ExtensionGroups.js';
import type { ExtensionTile } from './ExtensionGroups.js';
import { panelButton } from './PanelMenu.js';
import { PANEL_FAILURES, PANEL_LOGS, PANEL_TEXTS } from './PanelTexts.js';
import type { PanelHost, PanelSection } from './SiteControlsPanel.js';

export { EXTENSION_GRID_ATTRIBUTE };
const TILE_ATTRIBUTE = 'data-vivarcdi-extension-tile';
const MANAGE_ATTRIBUTE = 'data-vivarcdi-extension-manage';
const ID_ATTRIBUTE = 'data-extension-id';
const PINNED_ATTRIBUTE = 'data-vivarcdi-pinned';
const OFF_ATTRIBUTE = 'data-vivarcdi-off';
const EXPANDED_ATTRIBUTE = 'aria-expanded';
const ICON_SIZE = 24;
const EXTENSIONS_PAGE = 'vivaldi://extensions';

export interface ExtensionGridParts extends Omit<ExtensionMenuParts, 'extensions' | 'status'> {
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
  #groups: ExtensionGroups;
  #tiles: ExtensionTile[] = [];
  #heading: HTMLElement | null = null;
  #stopped = false;

  /**
   * The extensions section of the panel: Manage beside the title, then a tile per installed extension,
   * the pinned ones first and the turned-off ones behind a button.
   * A click runs the extension; a right click, or a click on one that is off, opens its menu by the tile.
   *
   * @param host The panel of this opening.
   * @param parts The extensions, the pins and what the tiles and their menus do.
   */
  constructor(host: PanelHost, parts: ExtensionGridParts) {
    this.#host = host;
    this.#parts = parts;
    this.#items = new ExtensionMenuItems({ ...parts, status: host.status });
    const isPinned = (id: string): boolean => parts.pinned.has(id);
    this.#groups = new ExtensionGroups(host.document, isPinned, () => host.menu.close());
  }

  /**
   * Draws Manage and the empty grids at once, and the extensions when they are read.
   *
   * @param slot The section of the panel.
   */
  public start(slot: HTMLElement): void {
    this.#heading = slot.querySelector('h2');
    slot.append(this.#manageButton(), ...this.#groups.elements);
    void this.#fill(slot);
  }

  /**
   * Drops the answers still on their way.
   */
  public stop(): void {
    this.#stopped = true;
  }

  async #fill(slot: HTMLElement): Promise<void> {
    const { extensions, ownId, logger } = this.#parts;
    try {
      const [installed, toolbar] = await Promise.all([extensions.installed(), extensions.toolbarExtensions()]);
      if (this.#stopped) return;
      const icons = new Map(toolbar.map(({ id, badgeIcon = '' }) => [id, badgeIcon]));
      this.#tiles = ExtensionList.of(installed, toolbar, ownId).map((extension) => ({
        extension,
        element: this.#tile(slot, extension, icons.get(extension.id) ?? ''),
      }));
      this.#groups.place(this.#tiles);
    } catch (error) {
      logger.error(PANEL_LOGS.extensionsUnread, error);
      this.#host.status.say(PANEL_FAILURES.extensions);
    }
  }

  #tile(slot: HTMLElement, extension: InstalledExtension, badgeIcon: string): HTMLElement {
    const { document, menu } = this.#host;
    const request = (): Parameters<typeof menu.show>[0] => ({
      kind: 'extension',
      title: extension.name,
      opener: tile,
      within: slot,
      items: this.#items.of(extension, () => this.#redraw(extension, tile, request)),
    });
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
    tile.setAttribute('title', PANEL_TEXTS.tileHint);
    tile.setAttribute(EXPANDED_ATTRIBUTE, 'false');
    this.#nameInHeading(tile, extension.name);
    this.#drawIcon(tile, { ...extension, badgeIcon });
    this.#mark(tile, extension);
    return tile;
  }

  /** Moves the tile to its group after a change, and keeps the menu and the focus with it. */
  #redraw(extension: InstalledExtension, tile: HTMLElement, request: () => Parameters<PanelHost['menu']['show']>[0]): void {
    if (this.#stopped) return;
    const expanded = tile.getAttribute(EXPANDED_ATTRIBUTE) === 'true';
    const focused = this.#host.document.activeElement === tile;
    this.#mark(tile, extension);
    this.#groups.place(this.#tiles);
    if (!extension.enabled && !this.#groups.open) this.#foldAway(expanded, focused);
    else if (expanded) this.#host.menu.show(request());
    else if (focused) tile.focus();
  }

  /** A tile that ends up folded away takes its menu with it and hands the focus to the fold. */
  #foldAway(expanded: boolean, focused: boolean): void {
    if (expanded) this.#host.menu.close();
    if (expanded || focused) this.#groups.fold.focus();
  }

  #nameInHeading(tile: HTMLElement, name: string): void {
    const read = (text: string) => (): void => {
      if (this.#heading !== null) this.#heading.textContent = text;
    };
    for (const type of ['mouseenter', 'focus']) tile.addEventListener(type, read(name));
    for (const type of ['mouseleave', 'blur']) tile.addEventListener(type, read(PANEL_TEXTS.extensions));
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

  #mark(tile: HTMLElement, { id, name, enabled }: InstalledExtension): void {
    const pinned = this.#parts.pinned.has(id);
    tile.toggleAttribute(PINNED_ATTRIBUTE, pinned);
    tile.toggleAttribute(OFF_ATTRIBUTE, !enabled);
    const states = [...(pinned ? [PANEL_TEXTS.pinnedState] : []), ...(enabled ? [] : [PANEL_TEXTS.turnedOffState])];
    tile.setAttribute('aria-label', [name, ...states].join(', '));
  }

  #manageButton(): HTMLElement {
    const manage = panelButton(this.#host.document, PANEL_TEXTS.manage, () => void this.#openExtensionsPage());
    manage.setAttribute(MANAGE_ATTRIBUTE, '');
    manage.textContent = PANEL_TEXTS.manage;
    return manage;
  }

  async #openExtensionsPage(): Promise<void> {
    try {
      await this.#parts.tabs.create({ url: EXTENSIONS_PAGE });
      this.#host.status.clear();
    } catch (error) {
      this.#parts.logger.error('could not open the extensions page', error);
      this.#host.status.say(PANEL_FAILURES.extensionsPage);
    }
  }
}
