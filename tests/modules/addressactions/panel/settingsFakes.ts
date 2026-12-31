import { BrowserSiteSettings } from '../../../../src/core/browser/BrowserSiteSettings.js';
import type {
  BlockingChoice,
  BlockingException,
  ContentSetting,
  EffectiveBlocking,
  SecurityInfo,
  SiteDataSummary,
  SiteOverride,
  SitePermission,
} from '../../../../src/core/browser/BrowserSiteSettings.js';
import type { Logger } from '../../../../src/core/support/Logger.js';
import { PanelMenu } from '../../../../src/modules/addressactions/panel/PanelMenu.js';
import { PanelStatus } from '../../../../src/modules/addressactions/panel/PanelStatus.js';
import type { PanelHost, PanelSection } from '../../../../src/modules/addressactions/panel/SiteControlsPanel.js';
import { FakeLogger } from '../popups/fakes.js';
import { handle, PanelDocument, PanelNode } from './fakes.js';

export const PAGE_URL = 'https://example.com/path?q=1';
export const TAB_ID = 4;

export const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

export class SiteBrowser {
  public overrides: SiteOverride[] = [];
  public defaults: Record<SitePermission, ContentSetting> = { javascript: 'allow', popups: 'block', sound: 'allow' };
  public category: string | undefined = 'ad_blocking_1';
  public secure = true;
  public stored = true;
  public exceptions: BlockingException[] = [];
  public missing = false;
  public summary: SiteDataSummary = {
    cookieCount: 3,
    storageCount: 2,
    totalSize: 0,
    thirdPartyCookiesAllowed: true,
    cookieSetting: 'allow',
  };
  public readFails = false;
  public clearFails = false;
  public hasBrowsingData = true;
  public calls: unknown[][] = [];
  public contentWrites: string[] = [];

  public readonly settings: BrowserSiteSettings;

  constructor() {
    this.settings = new BrowserSiteSettings(this.#chrome(), this.#vivaldi());
  }

  public named(name: string): unknown[][] {
    return this.calls.filter(([call]) => call === name).map(([, ...rest]) => rest);
  }

  #record(...call: unknown[]): void {
    if (this.missing) throw new Error(`${String(call[0])} failed`);
    this.calls.push(call);
  }

  #chrome(): ConstructorParameters<typeof BrowserSiteSettings>[0] {
    const setting = (permission: SitePermission): object => ({
      get: (details: { primaryUrl: string }, callback: (result: { setting: ContentSetting }) => void): void => {
        this.#record('contentSettings.get', permission, details.primaryUrl);
        callback({ setting: this.defaults[permission] });
      },
      set: (): void => void this.contentWrites.push(`set ${permission}`),
      clear: (): void => void this.contentWrites.push(`clear ${permission}`),
    });
    const host = {
      runtime: { getURL: (path: string): string => `chrome-extension://vivaldi/${path}` },
      contentSettings: { javascript: setting('javascript'), popups: setting('popups'), sound: setting('sound') },
    } as ConstructorParameters<typeof BrowserSiteSettings>[0];
    Object.defineProperty(host, 'browsingData', {
      enumerable: true,
      get: () => {
        if (!this.hasBrowsingData) return undefined;
        return {
          remove: (
            options: { origins: string[] },
            dataToRemove: Readonly<Record<string, boolean>>,
            callback: () => void,
          ): void => {
            this.#record('browsingData.remove', options, dataToRemove);
            if (this.clearFails) throw new Error('browsingData.remove failed');
            this.summary = { ...this.summary, cookieCount: 0, storageCount: 0 };
            callback();
          },
        };
      },
    });
    return host;
  }

  #vivaldi(): ConstructorParameters<typeof BrowserSiteSettings>[1] {
    return {
      sitePermissions: {
        getOverridesForSite: (origin: string, callback: (list: SiteOverride[]) => void): void => {
          this.#record('getOverridesForSite', origin);
          callback([...this.overrides]);
        },
        setSitePermission: (...call: [string, string, SitePermission, ContentSetting, () => void]): void => {
          const [origin, secondaryOrigin, permission, setting, callback] = call;
          this.#record('setSitePermission', origin, secondaryOrigin, permission, setting);
          this.overrides = this.overrides.filter((entry) => entry.permission !== permission);
          this.overrides.push({ origin, secondaryOrigin, permission, setting });
          callback();
        },
        getSecurityInfo: (tabId: number, callback: (info: SecurityInfo) => void): void => {
          this.#record('getSecurityInfo', tabId);
          callback({ isSecure: this.secure } as SecurityInfo);
        },
        showSiteDataDialog: (tabId: number, callback: () => void): void => {
          this.#record('showSiteDataDialog', tabId);
          callback();
        },
        getSiteData: (tabId: number, callback: (summary: SiteDataSummary) => void): void => {
          this.#record('getSiteData', tabId);
          if (this.readFails) throw new Error('getSiteData failed');
          callback({ ...this.summary });
        },
      },
      contentBlocking: {
        getAllBlockingCategoryOverrides: (group: string, callback: (list: BlockingException[]) => void): void => {
          this.#record('getAllBlockingCategoryOverrides', group);
          callback([...this.exceptions]);
        },
        getEffectiveBlockingCategories: (url: string, callback: (list: EffectiveBlocking[]) => void): void => {
          this.#record('getEffectiveBlockingCategories', url);
          const selected = this.category === undefined ? {} : { blocking_category: this.category };
          callback([{ group: 'ad_blocking', selected_category: selected as BlockingChoice }]);
        },
        overrideBlockingCategoryForDomain: (group: string, domain: string, ...rest: unknown[]): void => {
          const callback = rest.pop() as (success: boolean) => void;
          const choice = rest[0] as BlockingChoice | undefined;
          this.#record('overrideBlockingCategoryForDomain', group, domain, ...rest);
          if (this.stored) {
            this.category = choice?.blocking_category;
            this.exceptions = this.exceptions.filter((entry) => entry.domain !== domain);
            if (choice !== undefined) this.exceptions.push({ domain, selected_category: choice });
          }
          callback(this.stored);
        },
      },
    };
  }
}

export interface SectionSetup {
  document: PanelDocument;
  root: PanelNode;
  slot: PanelNode;
  section: PanelSection;
  browser: SiteBrowser;
  logger: FakeLogger;
  reloaded: number[];
  created: string[];
  closes: number[];
  /** The text of the status line. */
  status: () => string;
}

export interface SectionOptions {
  url?: string;
  noTab?: boolean;
  prepare?: (browser: SiteBrowser) => void;
  tabsFail?: boolean;
  reloadFails?: boolean;
  platform?: string;
}

export interface SectionParts {
  siteSettings: BrowserSiteSettings;
  tabs: {
    reload: (tabId: number) => Promise<void>;
    create: (properties: chrome.tabs.CreateProperties) => Promise<chrome.tabs.Tab>;
  };
  logger: Logger;
  platform: string;
}

/** A started section on a fake panel host, without waiting for its reads. */
export function startSection(
  create: (host: PanelHost, parts: SectionParts) => PanelSection,
  { url = PAGE_URL, noTab, prepare, tabsFail, reloadFails, platform = 'MacIntel' }: SectionOptions = {},
): SectionSetup {
  const document = new PanelDocument();
  const root = new PanelNode('div', document);
  const slot = new PanelNode('section', document);
  const logger = new FakeLogger();
  const browser = new SiteBrowser();
  prepare?.(browser);
  const reloaded: number[] = [];
  const created: string[] = [];
  const closes: number[] = [];
  const status = new PanelStatus(document.handle());
  const fail = (): void => {
    if (tabsFail === true) throw new Error('tabs failed');
  };
  const host: PanelHost = {
    document: document.handle(),
    anchor: handle(new PanelNode('button', document)),
    menu: new PanelMenu(document.handle(), handle(new PanelNode('div', document))),
    status,
    root: handle(root),
    close: (): void => void closes.push(1),
    tab: async () => (noTab === true ? undefined : ({ id: TAB_ID, url } as chrome.tabs.Tab)),
  };
  const section = create(host, {
    siteSettings: browser.settings,
    tabs: {
      reload: async (tabId): Promise<void> => {
        fail();
        if (reloadFails === true) throw new Error('reload failed');
        reloaded.push(tabId);
      },
      create: async (properties): Promise<chrome.tabs.Tab> => {
        fail();
        created.push(properties.url ?? '');
        return {} as chrome.tabs.Tab;
      },
    },
    logger: logger as unknown as Logger,
    platform,
  });
  section.start(handle(slot));
  return {
    status: () => status.element.textContent ?? '',
    document,
    root,
    slot,
    section,
    browser,
    logger,
    reloaded,
    created,
    closes,
  };
}

export function found(slot: PanelNode, selector: string): PanelNode {
  const node = slot.querySelector(selector);
  if (node === null) throw new Error(`nothing matches ${selector}`);
  return node;
}
