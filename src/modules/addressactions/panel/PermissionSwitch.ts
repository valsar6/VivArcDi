import type { SiteOverride, SitePermission } from '../../../core/browser/BrowserSiteSettings.js';
import { PanelIcons } from './PanelIcons.js';
import { panelButton, setPanelDisabled } from './PanelMenu.js';
import { showPanelReason } from './PanelReason.js';
import { PANEL_FAILURES, PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS, PERMISSION_VALUES } from './PanelTexts.js';
import type { SettingContext } from './SettingContext.js';
import type { WebPage } from './SiteSettingsRows.js';

const ROW_ATTRIBUTE = 'data-vivarcdi-setting';
const VALUE_ATTRIBUTE = 'data-vivarcdi-setting-value';
const TRACK_ATTRIBUTE = 'data-vivarcdi-track';
const CHECKED_ATTRIBUTE = 'aria-checked';

/**
 * @param overrides The exceptions of a site.
 * @param permission A permission.
 * @returns The exception of the whole site for that permission, when it has a value of its own.
 */
export const overrideOf = (overrides: readonly SiteOverride[], permission: SitePermission): SiteOverride | undefined =>
  overrides.find(
    (entry) =>
      entry.permission === permission && (entry.secondaryOrigin ?? '*') === '*' && entry.setting !== 'default',
  );

export class PermissionSwitch {
  public readonly element: HTMLElement;
  #permission: SitePermission;
  #context: SettingContext;
  #text: HTMLElement;
  /** Null until the value is read, and while it is written. */
  #page: WebPage | null = null;
  #checked = false;

  /**
   * One permission of the site as a switch that says its value in words.
   *
   * @param permission The permission.
   * @param context What the controls of the section share.
   */
  constructor(permission: SitePermission, context: SettingContext) {
    this.#permission = permission;
    this.#context = context;
    const { document } = context;
    this.element = panelButton(document, PANEL_TEXTS[permission], () => void this.#change());
    this.element.setAttribute(ROW_ATTRIBUTE, permission);
    this.element.setAttribute('role', 'switch');
    this.element.setAttribute(CHECKED_ATTRIBUTE, 'false');
    const icon = document.createElement('span');
    icon.innerHTML = PanelIcons[permission];
    const name = document.createElement('span');
    name.textContent = PANEL_TEXTS[permission];
    this.#text = document.createElement('span');
    this.#text.setAttribute(VALUE_ATTRIBUTE, '');
    const track = document.createElement('span');
    track.setAttribute(TRACK_ATTRIBUTE, '');
    this.element.append(icon, name, this.#text, track);
  }

  /**
   * Reads the value of the site and shows it; a value that cannot be read turns the switch off.
   *
   * @param page The page of the tab.
   * @param overrides The exceptions of the site, read by the caller.
   */
  public async load(page: WebPage, overrides: Promise<SiteOverride[]>): Promise<void> {
    const { siteSettings, logger, status, stopped } = this.#context;
    try {
      const setting =
        overrideOf(await overrides, this.#permission)?.setting ??
        (await siteSettings.defaultSetting(this.#permission, page.url));
      if (setting === 'default') throw new Error(`${this.#permission} has no value`);
      if (stopped()) return;
      this.#page = page;
      this.#checked = setting === 'allow' || setting === 'sessionOnly';
      this.#text.textContent = PERMISSION_VALUES[setting];
      this.element.setAttribute(CHECKED_ATTRIBUTE, String(this.#checked));
      this.element.setAttribute('aria-label', `${PANEL_TEXTS[this.#permission]}: ${PERMISSION_VALUES[setting]}`);
    } catch (error) {
      logger.error(PANEL_LOGS.settingFailed('read', this.#permission), error);
      status.say(PANEL_FAILURES.settingRead);
      setPanelDisabled(this.element, PANEL_REASONS.noApi);
      showPanelReason(this.element, PANEL_REASONS.noApi, this.element);
    }
  }

  async #change(): Promise<void> {
    const page = this.#page;
    if (page === null) return;
    this.#page = null;
    const { siteSettings, logger, status, changed } = this.#context;
    let written = false;
    try {
      await siteSettings.setPermission(page.origin, this.#permission, this.#checked ? 'block' : 'allow');
      written = true;
      status.clear();
    } catch (error) {
      logger.error(PANEL_LOGS.settingFailed('change', this.#permission), error);
      status.say(PANEL_FAILURES.settingChange);
    }
    await this.load(page, siteSettings.overrides(page.origin));
    if (written) changed(page, false);
  }
}
