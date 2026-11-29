import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import type { NoticeBoard } from '../../core/dom/Notices.js';
import type { Logger } from '../../core/support/Logger.js';

export const OPEN_FAILED_TEXT = 'VivArcDi Settings cannot be opened';

export const SETTINGS_PATH = 'vivarcdi/settings/settings.html';

/** What the opener needs from the window. */
export interface SettingsOpenerDependencies {
  readonly tabs: Pick<BrowserTabs, 'available' | 'create'>;
  readonly notices: NoticeBoard;
  readonly logger: Logger;
  readonly origin: string;
}

export class SettingsOpener {
  #deps: SettingsOpenerDependencies;

  /**
   * Opens the VivArcDi Settings page in a new tab.
   *
   * @param dependencies The tabs, the notices, the logger and the origin the page is served from.
   */
  constructor(dependencies: SettingsOpenerDependencies) {
    this.#deps = dependencies;
  }

  /**
   * Opens the page. When the tab cannot be created, logs one warning and shows a notice; never rejects.
   *
   * @returns Resolves when the tab is created or the failure is reported.
   */
  public async open(): Promise<void> {
    const { tabs, notices, logger, origin } = this.#deps;
    try {
      if (!tabs.available) {
        throw new Error('chrome.tabs is missing');
      }
      await tabs.create({ url: `${origin}/${SETTINGS_PATH}` });
    } catch (error) {
      logger.warn('could not open the VivArcDi Settings page', error);
      notices.show(OPEN_FAILED_TEXT, 'error');
    }
  }
}
