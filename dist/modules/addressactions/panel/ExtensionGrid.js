import { ExtensionList } from "../ExtensionList.js";
import { ExtensionMenuItems } from "./ExtensionMenuItems.js";
import { PanelIcons } from "./PanelIcons.js";
import { panelButton } from "./PanelMenu.js";
import { PANEL_LOGS, PANEL_TEXTS } from "./PanelTexts.js";
const EXTENSION_GRID_ATTRIBUTE = "data-vivarcdi-extension-grid";
const TILE_ATTRIBUTE = "data-vivarcdi-extension-tile";
const ADD_ATTRIBUTE = "data-vivarcdi-extension-add";
const ID_ATTRIBUTE = "data-extension-id";
const PINNED_ATTRIBUTE = "data-vivarcdi-pinned";
const OFF_ATTRIBUTE = "data-vivarcdi-off";
const EXPANDED_ATTRIBUTE = "aria-expanded";
const ICON_SIZE = 32;
const EXTENSIONS_PAGE = "vivaldi://extensions";
class ExtensionGrid {
  #host;
  #parts;
  #items;
  #stopped = false;
  /**
   * The extensions section of the panel: a tile per installed extension, then the tile that adds some.
   * A tile opens the menu of its extension under the grid.
   *
   * @param host The panel of this opening.
   * @param parts The extensions, the pins and what the tiles and their menus do.
   */
  constructor(host, parts) {
    this.#host = host;
    this.#parts = parts;
    this.#items = new ExtensionMenuItems({
      ...parts,
      run: (extension) => {
        host.close();
        parts.run(extension, host.anchor);
      }
    });
  }
  /**
   * Draws the grid with its add tile at once, and the extensions when they are read.
   *
   * @param slot The section of the panel.
   */
  start(slot) {
    const grid = this.#host.document.createElement("div");
    grid.setAttribute(EXTENSION_GRID_ATTRIBUTE, "");
    const add = this.#addTile();
    grid.append(add);
    slot.append(grid);
    void this.#fill(slot, grid, add);
  }
  /**
   * Drops the answers still on their way.
   */
  stop() {
    this.#stopped = true;
  }
  async #fill(slot, grid, add) {
    const { extensions, ownId, logger } = this.#parts;
    try {
      const [installed, toolbar] = await Promise.all([extensions.installed(), extensions.toolbarExtensions()]);
      if (this.#stopped) return;
      const tiles = ExtensionList.of(installed, toolbar, ownId).map((extension) => this.#tile(slot, extension));
      add.remove();
      grid.append(...tiles, add);
    } catch (error) {
      logger.error(PANEL_LOGS.extensionsUnread, error);
    }
  }
  #tile(slot, extension) {
    const { document, menu } = this.#host;
    const request = () => ({
      kind: "extension",
      title: extension.name,
      opener: tile,
      within: slot,
      items: this.#items.of(extension, redraw)
    });
    const redraw = () => {
      if (this.#stopped) return;
      this.#mark(tile, extension);
      if (tile.getAttribute(EXPANDED_ATTRIBUTE) === "true") menu.show(request());
    };
    const tile = panelButton(document, extension.name, () => menu.toggle(request()));
    tile.setAttribute(TILE_ATTRIBUTE, "");
    tile.setAttribute(ID_ATTRIBUTE, extension.id);
    tile.setAttribute("title", extension.name);
    tile.setAttribute(EXPANDED_ATTRIBUTE, "false");
    tile.append(this.#icon(extension.id));
    this.#mark(tile, extension);
    return tile;
  }
  #icon(id) {
    const icon = this.#host.document.createElement("img");
    icon.setAttribute("src", this.#parts.extensions.iconUrl(id, ICON_SIZE));
    icon.setAttribute("alt", "");
    icon.setAttribute("draggable", "false");
    return icon;
  }
  #mark(tile, { id, enabled }) {
    tile.toggleAttribute(PINNED_ATTRIBUTE, this.#parts.pinned.has(id));
    tile.toggleAttribute(OFF_ATTRIBUTE, !enabled);
  }
  #addTile() {
    const add = panelButton(this.#host.document, PANEL_TEXTS.addExtensions, () => void this.#openExtensionsPage());
    add.setAttribute(ADD_ATTRIBUTE, "");
    add.setAttribute("title", PANEL_TEXTS.addExtensions);
    add.innerHTML = PanelIcons.add;
    return add;
  }
  async #openExtensionsPage() {
    try {
      await this.#parts.tabs.create({ url: EXTENSIONS_PAGE });
    } catch (error) {
      this.#parts.logger.error("could not open the extensions page", error);
    }
  }
}
export {
  EXTENSION_GRID_ATTRIBUTE,
  ExtensionGrid
};
