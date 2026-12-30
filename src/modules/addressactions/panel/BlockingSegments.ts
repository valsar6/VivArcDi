import type { BlockingChoice } from '../../../core/browser/BrowserSiteSettings.js';
import { PanelIcons } from './PanelIcons.js';
import { panelButton, setPanelDisabled } from './PanelMenu.js';
import { showPanelReason } from './PanelReason.js';
import { BLOCKING_VALUES, PANEL_FAILURES, PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from './PanelTexts.js';
import type { SettingContext } from './SettingContext.js';
import type { WebPage } from './SiteSettingsRows.js';

const ROW_ATTRIBUTE = 'data-vivarcdi-setting';
const VALUE_ATTRIBUTE = 'data-vivarcdi-setting-value';
const LEVEL_ATTRIBUTE = 'data-vivarcdi-level';
const PRESSED_ATTRIBUTE = 'aria-pressed';
const BLOCKING_GROUP = 'ad_blocking';
const LEVELS = ['off', 'ad_blocking_1', 'ad_blocking_2', 'ad_blocking_3'] as const;
const UNKNOWN_LEVEL = 'Custom';

type Level = (typeof LEVELS)[number];

export class BlockingSegments {
  public readonly element: HTMLElement;
  #context: SettingContext;
  #text: HTMLElement;
  #segments: ReadonlyMap<Level, HTMLElement>;
  /** Null until the level is read, and while it is written. */
  #page: WebPage | null = null;

  /**
   * The ad and tracker blocking level of the site as four segments, one of them pressed.
   *
   * @param context What the controls of the section share.
   */
  constructor(context: SettingContext) {
    this.#context = context;
    const { document } = context;
    this.element = document.createElement('div');
    this.element.setAttribute(ROW_ATTRIBUTE, 'blocking');
    this.element.setAttribute('role', 'group');
    this.element.setAttribute('aria-label', PANEL_TEXTS.blocking);
    const icon = document.createElement('span');
    icon.innerHTML = PanelIcons.blocking;
    const name = document.createElement('span');
    name.textContent = PANEL_TEXTS.blocking;
    this.#text = document.createElement('span');
    this.#text.setAttribute(VALUE_ATTRIBUTE, '');
    this.#segments = new Map(LEVELS.map((level) => [level, this.#segment(level)]));
    this.element.append(icon, name, this.#text, ...this.#segments.values());
  }

  /**
   * Reads the level of the site and presses its segment; a level that cannot be read turns them all off.
   *
   * @param page The page of the tab.
   */
  public async load(page: WebPage): Promise<void> {
    const { siteSettings, logger, status, stopped } = this.#context;
    try {
      const groups = await siteSettings.blockingCategories(page.url);
      const group = groups.find((entry) => entry.group === BLOCKING_GROUP);
      if (group === undefined) throw new Error(`no blocking group ${BLOCKING_GROUP}`);
      if (stopped()) return;
      this.#page = page;
      this.#press(group.selected_category.blocking_category ?? 'off');
    } catch (error) {
      logger.error(PANEL_LOGS.settingFailed('read', 'blocking'), error);
      status.say(PANEL_FAILURES.settingRead);
      this.turnOff(PANEL_REASONS.noApi, this.element);
    }
  }

  /**
   * @param reason Why no level can be chosen.
   * @param container What receives the reason as text.
   */
  public turnOff(reason: string, container: HTMLElement): void {
    this.#segments.forEach((segment) => {
      setPanelDisabled(segment, reason);
      showPanelReason(segment, reason, container);
    });
  }

  #segment(level: Level): HTMLElement {
    const label = BLOCKING_VALUES[level];
    const segment = panelButton(this.#context.document, `${PANEL_TEXTS.blocking}: ${label}`, () => void this.#choose(level));
    segment.setAttribute(LEVEL_ATTRIBUTE, level);
    segment.setAttribute(PRESSED_ATTRIBUTE, 'false');
    segment.textContent = label;
    return segment;
  }

  #press(category: string): void {
    this.#segments.forEach((segment, level) => segment.setAttribute(PRESSED_ATTRIBUTE, String(level === category)));
    this.#text.textContent = LEVELS.some((level) => level === category) ? '' : UNKNOWN_LEVEL;
  }

  async #choose(level: Level): Promise<void> {
    const page = this.#page;
    if (page === null || this.#segments.get(level)?.getAttribute(PRESSED_ATTRIBUTE) === 'true') return;
    this.#page = null;
    const { siteSettings, logger, status, changed, reload } = this.#context;
    const choice: BlockingChoice = level === 'off' ? {} : { blocking_category: level };
    try {
      if (!(await siteSettings.setBlocking(page.hostname, choice))) {
        throw new Error('Vivaldi did not store the blocking level');
      }
      status.clear();
      this.#press(level);
      await reload(page);
      changed(page, true);
    } catch (error) {
      logger.error(PANEL_LOGS.settingFailed('change', 'blocking'), error);
      status.say(PANEL_FAILURES.settingChange);
    }
    this.#page = page;
  }
}
