import type { FrameTiming } from '../../core/support/FrameTask.js';
import type { SubtreeWatcher } from '../../core/dom/KeptElement.js';
import { Module } from '../../core/boot/Module.js';
import type { ModuleContext } from '../../core/boot/Module.js';
import type { Timers } from '../../core/support/Timers.js';
import { WorkspaceNames } from '../../core/workspaces/WorkspaceNames.js';
import { LibraryEntries } from '../../shared/library/LibraryEntries.js';
import { FolderCommands } from '../../shared/links/FolderCommands.js';
import { PanelBar } from '../../shared/panels/PanelBar.js';
import { ElementGestures } from '../../shared/spaces/ElementGestures.js';
import { MenuWarnings } from '../../shared/spaces/MenuWarnings.js';
import { Poll } from '../../shared/spaces/Poll.js';
import { QuietMoment } from '../../shared/spaces/QuietMoment.js';
import { WorkspaceCreator } from '../../shared/spaces/WorkspaceCreator.js';
import { WorkspaceMenu } from '../../shared/spaces/WorkspaceMenu.js';
import { LibraryButton } from './LibraryButton.js';
import { LibraryMenu } from './LibraryMenu.js';
import { NewTabFocus } from './NewTabFocus.js';
import { PanelItems } from './PanelItems.js';
import { PlusMenu } from './PlusMenu.js';

export const SINGLE_COLUMN_ATTRIBUTE = 'data-vivarcdi-single-column';

export interface SingleColumnParts {
  browser: HTMLElement;
  container: string;
  bar: PanelBar;
}

export interface SingleColumnDependencies {
  /** Frame scheduling for the button, replaceable in tests. */
  readonly frames?: FrameTiming;
  /** Timers of the menus, replaceable in tests. */
  readonly timers?: Timers;
  /** Watcher of the tab bar, replaceable in tests. */
  readonly watch?: SubtreeWatcher;
}

export class SingleColumn extends Module {
  public static override id = 'single-column';

  #dependencies: SingleColumnDependencies;
  #stops: Array<() => void> = [];

  /**
   * @param dependencies Frame scheduling, timers and the watcher, replaceable in tests.
   */
  constructor(dependencies: SingleColumnDependencies = {}) {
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
  public override start(context: ModuleContext): void {
    const parts = this.#parts(context);
    if (typeof parts === 'string') {
      context.logger.warn(`the single column is off: ${parts}`);
      return;
    }
    this.#mount(context, parts);
  }

  /**
   * Removes the button, its menu and the mark, and gives the bottom slot back.
   */
  public override stop(): void {
    this.#stops.reverse().forEach((stop) => stop());
    this.#stops = [];
  }

  #parts({ document, selectors }: ModuleContext): SingleColumnParts | string {
    const bar = PanelBar.of(document, selectors);
    if (bar === null) {
      return 'the panel bar selector';
    }
    if (!selectors.has('tabsContainer')) {
      return 'the tabs container selector';
    }
    if (!selectors.has('browser')) {
      return 'the browser element';
    }
    const browser = document.querySelector<HTMLElement>(selectors.get('browser'));
    return browser === null ? 'the browser element' : { browser, container: selectors.get('tabsContainer'), bar };
  }

  #mount(context: ModuleContext, { browser, container, bar }: SingleColumnParts): void {
    const { document, logger } = context;
    const entries = LibraryEntries.of(document);
    const panels = new PanelItems(document, bar, logger);
    const timers = this.#dependencies.timers === undefined ? {} : { timers: this.#dependencies.timers };
    const menu = new LibraryMenu({ document, parent: (): Element => browser, entries, panels, ...timers });
    this.#stops.push(() => menu.stop());
    const placement = this.#dependencies.frames === undefined ? {} : { timing: this.#dependencies.frames };
    const button = new LibraryButton(document, container, (anchor) => menu.toggle(anchor), { root: browser, ...placement });
    button.start();
    this.#stops.push(() => button.stop());
    browser.setAttribute(SINGLE_COLUMN_ATTRIBUTE, '');
    this.#stops.push(() => browser.removeAttribute(SINGLE_COLUMN_ATTRIBUTE));
    entries.setHosted(true);
    this.#stops.push(() => entries.setHosted(false));
    this.#mountPlus(context, browser);
  }

  #mountPlus(context: ModuleContext, browser: HTMLElement): void {
    const { document, selectors } = context;
    const view = document.defaultView;
    if (view === null || !selectors.has('tabBarNewTabButton')) {
      return;
    }
    const selector = selectors.get('tabBarNewTabButton');
    const gestures = new ElementGestures(view);
    const poll = new Poll();
    const warnings = new MenuWarnings(context.logger);
    const workspaceMenu = new WorkspaceMenu(document, selectors, { gestures, poll, editor: { openEditor: (): Promise<boolean> => Promise.resolve(false) }, warnings });
    const creator = new WorkspaceCreator({
      menu: workspaceMenu,
      quiet: new QuietMoment(document),
      names: new WorkspaceNames(context.prefs, () => undefined, context.logger),
      poll,
      warnings,
    });
    const timers = this.#dependencies.timers === undefined ? {} : { timers: this.#dependencies.timers };
    const watching = this.#dependencies.watch === undefined ? {} : { watch: this.#dependencies.watch };
    const plus = new PlusMenu({
      document,
      parent: (): Element => browser,
      selector,
      gestures,
      folders: FolderCommands.of(document),
      creator,
      notices: context.notices,
      ...timers,
    });
    plus.start();
    this.#stops.push(() => plus.stop());
    const timing = this.#dependencies.frames === undefined ? {} : { timing: this.#dependencies.frames };
    const focus = new NewTabFocus({ document, selector, root: browser, ...watching, ...timing });
    focus.start();
    this.#stops.push(() => focus.stop());
  }
}
