import { AddressField } from "../../shared/newtab/AddressField.js";
import { DomQuery } from "../../core/dom/DomQuery.js";
import { Module } from "../../core/boot/Module.js";
import { NewTabOpener } from "../../shared/newtab/NewTabOpener.js";
import { NewTabRow } from "../../shared/newtab/NewTabRow.js";
import { TabBarAnchor } from "../../core/dom/TabBarAnchor.js";
import { SidebarColors } from "../../shared/look/SidebarColors.js";
import { Palettes } from "../../shared/look/Palettes.js";
import { SkinChoice } from "./SkinChoice.js";
import { ScrollMark } from "./ScrollMark.js";
import { SIDEBAR_LOOK_OPTIONS } from "./SidebarLookOptions.js";
import { ThemePalettes } from "./ThemePalettes.js";
import { VivaldiInk } from "./VivaldiInk.js";
const THEME_KEY = "vivaldi.themes.current";
const NEW_TAB_ORDER = 30;
class SidebarLook extends Module {
  static id = "sidebar-look";
  static options = SIDEBAR_LOOK_OPTIONS;
  #stops = [];
  /**
   * Gives the vertical tab bar Arc's look: marks Vivaldi's root so that `sidebar-look.css` applies,
   * sets the colors of the palette of the selected VivArcDi theme (else the `palette` option) and
   * follows a change of theme, marks the tab list while it scrolls and adds a `+ New Tab` row before
   * today's tabs. Everything is removed on stop, and nothing is touched while the module is disabled.
   *
   * @param context What the module may use.
   */
  async start({ document, selectors, options, prefs, storage, tabs, runtime, logger }) {
    const browser = DomQuery.require(document, selectors.get("browser"));
    const colors = SidebarColors.of(document, browser);
    const skin = SkinChoice.of(storage, logger);
    const source = { document, browser, prefs, fallback: options.palette, skin };
    this.#stops.push(() => colors.setBase(null));
    const paint = async () => colors.setBase(await this.#palette(source));
    await paint();
    this.#follow(prefs, () => void paint().catch((error) => logger.warn("the palette could not follow the theme", error)));
    this.#stops.push(skin.onChange(() => void paint().catch((error) => logger.warn("the palette could not follow the skin", error))));
    const scroll = new ScrollMark(document, selectors.get("tabBar"));
    scroll.start();
    this.#stops.push(() => scroll.stop());
    if (tabs.available && selectors.has("tabListHost") && selectors.has("addressField")) {
      const opener = new NewTabOpener(tabs, runtime, new AddressField(document, selectors.get("addressField")));
      const row = new NewTabRow(document, () => void opener.open().catch((error) => logger.warn("new tab failed", error)));
      try {
        this.#stops.push(TabBarAnchor.of(document, selectors.get("tabListHost"), selectors.get("browser")).add(row.element, NEW_TAB_ORDER));
      } catch (error) {
        logger.warn("the New Tab row is off", error);
      }
    }
  }
  /**
   * Removes the marks, the colors, the row and every listener.
   */
  stop() {
    this.#stops.reverse().forEach((stop) => stop());
    this.#stops = [];
  }
  async #palette({ document, browser, prefs, fallback, skin }) {
    const name = await this.#paletteName(prefs, fallback, skin);
    const palette = Palettes.byName(name);
    const ink = name === Palettes.vivaldiName ? VivaldiInk.override(document, browser) : null;
    return ink === null ? palette : { ...palette, ink };
  }
  async #paletteName(prefs, fallback, skin) {
    const stored = skin.get();
    const option = stored === "palette" && fallback === Palettes.vivaldiName ? Palettes.defaultName : fallback;
    if (stored === Palettes.vivaldiName || option === Palettes.vivaldiName) {
      return Palettes.vivaldiName;
    }
    if (!prefs.available) {
      return option;
    }
    return ThemePalettes.paletteFor(await prefs.get(THEME_KEY)) ?? option;
  }
  #follow(prefs, repaint) {
    if (prefs.available && prefs.canFollow) {
      this.#stops.push(prefs.onChange(THEME_KEY, repaint));
    }
  }
}
export {
  SidebarLook
};
