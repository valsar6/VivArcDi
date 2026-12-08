import { PanelKeys } from "./PanelKeys.js";
import { PanelMenu } from "./PanelMenu.js";
import { PANEL_TEXTS } from "./PanelTexts.js";
const PANEL_ATTRIBUTE = "data-vivarcdi-site-controls";
const SECTION_ATTRIBUTE = "data-vivarcdi-section";
const TILES = "button[data-vivarcdi-extension-tile], button[data-vivarcdi-extension-add]";
const SLOTS = [
  { key: "pageActions", id: "page-actions", heading: null },
  { key: "extensions", id: "extensions", heading: PANEL_TEXTS.extensions },
  { key: "siteSettings", id: "site-settings", heading: PANEL_TEXTS.siteSettings },
  { key: "footer", id: "footer", heading: null }
];
class SiteControlsPanel {
  element;
  #menu;
  #mounted = [];
  #keys = null;
  #tab = null;
  /**
   * The root of the site controls panel and its sections, in order.
   *
   * @param parts The document, the button, how to close, how to read the tab and what fills each section.
   */
  constructor(parts) {
    this.#menu = new PanelMenu(parts.document);
    this.element = parts.document.createElement("div");
    this.element.setAttribute(PANEL_ATTRIBUTE, "");
    this.element.setAttribute("role", "dialog");
    this.element.setAttribute("aria-label", PANEL_TEXTS.panel);
    this.element.setAttribute("tabindex", "-1");
    this.#build(parts, this.#host(parts));
  }
  /**
   * Starts every section in its slot.
   */
  start() {
    this.#mounted.forEach(({ section, slot }) => section.start(slot));
    this.#keys?.start();
  }
  /**
   * Stops the sections, the menu and the arrow keys.
   */
  stop() {
    this.#keys?.stop();
    this.#menu.close();
    this.#mounted.forEach(({ section }) => section.stop());
  }
  /**
   * Gives the focus to the first control, the first page action.
   */
  focusFirst() {
    this.element.querySelector("button")?.focus();
  }
  /**
   * Gives the focus to the panel itself.
   */
  focusPanel() {
    this.element.focus();
  }
  #host({ document, anchor, close, activeTab }) {
    return { document, anchor, menu: this.#menu, close, tab: () => this.#tab ??= activeTab() };
  }
  #build({ document, sections }, host) {
    for (const { key, id, heading } of SLOTS) {
      const factory = sections[key];
      if (factory === null) continue;
      const slot = this.#slot(document, id, heading);
      if (key === "extensions") this.#keys = new PanelKeys(slot, TILES);
      this.#mounted.push({ section: factory(host), slot });
    }
  }
  #slot(document, id, heading) {
    const slot = document.createElement("section");
    slot.setAttribute(SECTION_ATTRIBUTE, id);
    if (heading !== null) {
      const title = document.createElement("h2");
      title.textContent = heading;
      slot.append(title);
    }
    this.element.append(slot);
    return slot;
  }
}
export {
  SiteControlsPanel
};
