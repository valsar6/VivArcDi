import type { BrowserSiteSettings } from '../../../core/browser/BrowserSiteSettings.js';
import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import type { Logger } from '../../../core/support/Logger.js';
import type { PanelStatus } from './PanelStatus.js';
import type { WebPage } from './SiteSettingsRows.js';

/** What the controls of the site settings section share. */
export interface SettingContext {
  document: Document;
  siteSettings: Pick<
    BrowserSiteSettings,
    | 'overrides'
    | 'defaultSetting'
    | 'setPermission'
    | 'blockingCategories'
    | 'setBlocking'
    | 'removeBlocking'
    | 'blockingExceptions'
  >;
  tabs: Pick<BrowserTabs, 'reload'>;
  logger: Logger;
  status: PanelStatus;
  stopped: () => boolean;
  /** Called after a value of the site was written; `reloaded` is false when the page still shows the old one. */
  changed: (page: WebPage, reloaded: boolean) => void;
  /** Reloads the tab of the page; says and logs when it cannot. */
  reload: (page: WebPage) => Promise<void>;
}
