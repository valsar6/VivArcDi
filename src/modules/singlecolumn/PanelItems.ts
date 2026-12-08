import type { Logger } from '../../core/support/Logger.js';
import type { PanelBar } from '../../shared/panels/PanelBar.js';
import type { MenuRow } from './BottomMenu.js';
import { GlobeIcon } from './GlobeIcon.js';

export const WEB_PANEL_PREFIX = 'WEBPANEL_';

const BUILT_IN: ReadonlyArray<readonly [string, string]> = [
  ['PanelBookmarks', 'Bookmarks'],
  ['PanelDownloads', 'Downloads'],
  ['PanelHistory', 'History'],
  ['PanelNotes', 'Notes'],
  ['PanelReadingList', 'Reading list'],
  ['PanelWindow', 'Window'],
];
const BUILT_IN_ICON = 'span.button-icon > svg';
const MISSING_REASON = "Not in Vivaldi's panel bar";
const WEB_PANELS_HEADING = 'Web panels';
const UNNAMED_WEB_PANEL = 'Web panel';

export class PanelItems {
  #document: Document;
  #bar: PanelBar;
  #logger: Logger;
  #warned = new Set<string>();

  /**
   * The rows of the Library menu that open Vivaldi's panels, read from the panel bar at each
   * opening so that a panel added or removed since is seen.
   *
   * @param document The browser window document.
   * @param bar The panel bar, hidden but still able to open a panel.
   * @param logger Warns once per panel that the bar does not hold.
   */
  constructor(document: Document, bar: PanelBar, logger: Logger) {
    this.#document = document;
    this.#bar = bar;
    this.#logger = logger;
  }

  /**
   * @returns The rows of the built-in panels, then the web panels under their heading when there
   *   is at least one.
   */
  public rows(): MenuRow[] {
    const builtIn = BUILT_IN.map(([name, label]) => this.#builtIn(name, label));
    const web = this.#bar.webPanels().map((panel) => this.#web(panel.id, panel.title, panel.icon));
    return web.length === 0 ? builtIn : [...builtIn, { kind: 'heading', label: WEB_PANELS_HEADING }, ...web];
  }

  #builtIn(name: string, label: string): MenuRow {
    const button = this.#bar.button(name);
    if (button === null) {
      this.#warn(label, name);
      return { kind: 'command', id: name, label, run: (): void => undefined, checked: false, disabledReason: MISSING_REASON };
    }
    return this.#command(name, label, button.querySelector(BUILT_IN_ICON));
  }

  #web(id: string, title: string, icon: Element | null): MenuRow {
    return this.#command(id, title === '' ? UNNAMED_WEB_PANEL : title, icon ?? GlobeIcon.create(this.#document));
  }

  #command(id: string, label: string, icon: Element | null): MenuRow {
    return {
      kind: 'command',
      id,
      label,
      ...(icon === null ? {} : { icon: icon.cloneNode(true) as Element }),
      checked: this.#bar.isOpen(id),
      run: (): void => void this.#bar.show(id),
    };
  }

  #warn(label: string, name: string): void {
    if (this.#warned.has(name)) {
      return;
    }
    this.#warned.add(name);
    this.#logger.warn(`the library item ${label} is off: the panel bar has no "${name}"`);
  }
}
