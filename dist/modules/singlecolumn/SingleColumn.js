import { Module } from "../../core/boot/Module.js";
import { WorkspaceNames } from "../../core/workspaces/WorkspaceNames.js";
import { LibraryEntries } from "../../shared/library/LibraryEntries.js";
import { FolderCommands } from "../../shared/links/FolderCommands.js";
import { PanelBar } from "../../shared/panels/PanelBar.js";
import { ElementGestures } from "../../shared/spaces/ElementGestures.js";
import { MenuWarnings } from "../../shared/spaces/MenuWarnings.js";
import { Poll } from "../../shared/spaces/Poll.js";
import { QuietMoment } from "../../shared/spaces/QuietMoment.js";
import { WorkspaceCreator } from "../../shared/spaces/WorkspaceCreator.js";
import { WorkspaceMenu } from "../../shared/spaces/WorkspaceMenu.js";
import { LibraryButton } from "./LibraryButton.js";
import { LibraryMenu } from "./LibraryMenu.js";
import { NewTabFocus } from "./NewTabFocus.js";
import { PanelItems } from "./PanelItems.js";
import { PlusMenu } from "./PlusMenu.js";
const SINGLE_COLUMN_ATTRIBUTE = "data-vivarcdi-single-column";
class SingleColumn extends Module {
  static id = "single-column";
  #dependencies;
  #stops = [];
  /**
   * @param dependencies Frame scheduling, timers and the watcher, replaceable in tests.
   */
  constructor(dependencies = {}) {
    super();
    this.#dependencies = dependencies;
  }
  /**
   * One column at the side of the window: hides Vivaldi's panel bar with a mark, puts the Library
   * button with its menu in the place of the Archive icon, takes over Vivaldi's `NewTab` for the
   * "+" menu and tells the modules that offer a Library item that the slot is taken. It stays off,
   * with one warning, when Vivaldi's panel bar, tabs container or browser element is missing, and
   * the panel bar stays visible then.
   *
   * @param context What the module may use.
   */
  start(context) {
    const parts = this.#parts(context);
    if (typeof parts === "string") {
      context.logger.warn(`the single column is off: ${parts}`);
      return;
    }
    this.#mount(context, parts);
  }
  /**
   * Removes the button, its menu and the mark, and gives the bottom slot back.
   */
  stop() {
    this.#stops.reverse().forEach((stop) => stop());
    this.#stops = [];
  }
  #parts({ document, selectors }) {
    const bar = PanelBar.of(document, selectors);
    if (bar === null) {
      return "the panel bar selector";
    }
    if (!selectors.has("tabsContainer")) {
      return "the tabs container selector";
    }
    if (!selectors.has("browser")) {
      return "the browser element";
    }
    const browser = document.querySelector(selectors.get("browser"));
    return browser === null ? "the browser element" : { browser, container: selectors.get("tabsContainer"), bar };
  }
  #mount(context, { browser, container, bar }) {
    const { document, logger } = context;
    const entries = LibraryEntries.of(document);
    const panels = new PanelItems(document, bar, logger);
    const timers = this.#dependencies.timers === void 0 ? {} : { timers: this.#dependencies.timers };
    const menu = new LibraryMenu({ document, parent: () => browser, entries, panels, ...timers });
    this.#stops.push(() => menu.stop());
    const placement = this.#dependencies.frames === void 0 ? {} : { timing: this.#dependencies.frames };
    const button = new LibraryButton(document, container, (anchor) => menu.toggle(anchor), { root: browser, ...placement });
    button.start();
    this.#stops.push(() => button.stop());
    browser.setAttribute(SINGLE_COLUMN_ATTRIBUTE, "");
    this.#stops.push(() => browser.removeAttribute(SINGLE_COLUMN_ATTRIBUTE));
    entries.setHosted(true);
    this.#stops.push(() => entries.setHosted(false));
    this.#mountPlus(context, browser);
  }
  #mountPlus(context, browser) {
    const { document, selectors } = context;
    const view = document.defaultView;
    if (view === null || !selectors.has("tabBarNewTabButton")) {
      return;
    }
    const selector = selectors.get("tabBarNewTabButton");
    const gestures = new ElementGestures(view);
    const poll = new Poll();
    const warnings = new MenuWarnings(context.logger);
    const workspaceMenu = new WorkspaceMenu(document, selectors, { gestures, poll, editor: { openEditor: () => Promise.resolve(false) }, warnings });
    const creator = new WorkspaceCreator({
      menu: workspaceMenu,
      quiet: new QuietMoment(document),
      names: new WorkspaceNames(context.prefs, () => void 0, context.logger),
      poll,
      warnings
    });
    const timers = this.#dependencies.timers === void 0 ? {} : { timers: this.#dependencies.timers };
    const watching = this.#dependencies.watch === void 0 ? {} : { watch: this.#dependencies.watch };
    const plus = new PlusMenu({
      document,
      parent: () => browser,
      selector,
      gestures,
      folders: FolderCommands.of(document),
      creator,
      notices: context.notices,
      ...timers
    });
    plus.start();
    this.#stops.push(() => plus.stop());
    const timing = this.#dependencies.frames === void 0 ? {} : { timing: this.#dependencies.frames };
    const focus = new NewTabFocus({ document, selector, root: browser, ...watching, ...timing });
    focus.start();
    this.#stops.push(() => focus.stop());
  }
}
export {
  SINGLE_COLUMN_ATTRIBUTE,
  SingleColumn
};
