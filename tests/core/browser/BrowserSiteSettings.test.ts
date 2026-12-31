import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BrowserSiteSettings } from '../../../src/core/browser/BrowserSiteSettings.js';
import type {
  BlockingException,
  EffectiveBlocking,
  SecurityInfo,
  SiteChromeHost,
  SiteDataSummary,
  SiteOverride,
  VivaldiSiteHost,
} from '../../../src/core/browser/BrowserSiteSettings.js';

const OVERRIDE: SiteOverride = { origin: 'https://example.com:443', permission: 'javascript', setting: 'block' };

const BLOCKING: EffectiveBlocking = { group: 'ad_blocking', selected_category: { blocking_category: 'ad_blocking_1' } };

const EXCEPTION: BlockingException = { domain: 'example.com', selected_category: {} };

const SECURITY: SecurityInfo = {
  connectionStatus: 'encrypted',
  identityStatus: 'cert',
  issuerName: 'Issuer',
  isSecure: true,
  safeBrowsingStatus: 'none',
};

const SITE_DATA: SiteDataSummary = {
  cookieCount: 3,
  storageCount: 2,
  totalSize: 0,
  thirdPartyCookiesAllowed: true,
  cookieSetting: 'allow',
};

const SITE_DATA_TYPES = {
  cookies: true,
  localStorage: true,
  indexedDB: true,
  cacheStorage: true,
  serviceWorkers: true,
  fileSystems: true,
  webSQL: true,
};

interface Setup {
  settings: BrowserSiteSettings;
  calls: unknown[][];
}

type Recorder =<T>(name: string, args: unknown[], value: T, callback: (result: T) => void) => void;

function contentSettingsOf(record: Recorder): NonNullable<SiteChromeHost['contentSettings']> {
  const setting = (name: string): object => ({
    get: (details: unknown, callback: (result: { setting: string }) => void) =>
      record(`${name}.get`, [details], { setting: 'allow' }, callback),
    set: () => record(`${name}.set`, [], undefined, () => undefined),
    clear: () => record(`${name}.clear`, [], undefined, () => undefined),
  });
  return { javascript: setting('javascript'), popups: setting('popups'), sound: setting('sound') } as NonNullable<
    SiteChromeHost['contentSettings']
  >;
}

function vivaldiOf(record: Recorder): VivaldiSiteHost {
  return {
    sitePermissions: {
      getOverridesForSite: (origin, callback) => record('getOverridesForSite', [origin], [OVERRIDE], callback),
      setSitePermission: (...[origin, secondary, permission, setting, callback]) =>
        record('setSitePermission', [origin, secondary, permission, setting], undefined, callback),
      getSecurityInfo: (tabId, callback) => record('getSecurityInfo', [tabId], SECURITY, callback),
      showSiteDataDialog: (tabId, callback) => record('showSiteDataDialog', [tabId], undefined, callback),
      getSiteData: (tabId, callback) => record('getSiteData', [tabId], SITE_DATA, callback),
    },
    contentBlocking: {
      getAllBlockingCategoryOverrides: (group, callback) =>
        record('getAllBlockingCategoryOverrides', [group], [EXCEPTION], callback),
      getEffectiveBlockingCategories: (url, callback) =>
        record('getEffectiveBlockingCategories', [url], [BLOCKING], callback),
      overrideBlockingCategoryForDomain: (group: string, domain: string, ...rest: unknown[]): void => {
        const callback = rest.pop() as (success: boolean) => void;
        record('overrideBlockingCategoryForDomain', [group, domain, ...rest], true, callback);
      },
    },
  };
}

function setUp(lastError?: string, browsingData = true): Setup {
  const calls: unknown[][] = [];
  const record: Recorder =(name, args, value, callback) => {
    calls.push([name, ...args]);
    callback(value);
  };
  const chromeApi: SiteChromeHost = {
    runtime: {
      lastError: lastError === undefined ? undefined : { message: lastError },
      getURL: (path) => `chrome-extension://vivaldi/${path}`,
    },
    contentSettings: contentSettingsOf(record),
    browsingData: browsingData
      ? {
          remove: (options, dataToRemove, callback) =>
            record('browsingData.remove', [options, dataToRemove], undefined, callback),
        }
      : undefined,
  };
  const settings = new BrowserSiteSettings(chromeApi, vivaldiOf(record));
  return { settings, calls };
}

const without = (): BrowserSiteSettings => new BrowserSiteSettings(undefined, undefined);

test('reads the overrides of an origin with its explicit port', async () => {
  const { settings, calls } = setUp();
  assert.deepEqual(await settings.overrides('https://example.com'), [OVERRIDE]);
  await settings.overrides('http://example.com');
  await settings.overrides('https://example.com:8443');
  assert.deepEqual(calls, [
    ['getOverridesForSite', 'https://example.com:443'],
    ['getOverridesForSite', 'http://example.com:80'],
    ['getOverridesForSite', 'https://example.com:8443'],
  ]);
});

test('reads the default of a permission for the page', async () => {
  const { settings, calls } = setUp();
  assert.equal(await settings.defaultSetting('popups', 'https://example.com/a'), 'allow');
  assert.deepEqual(calls, [['popups.get', { primaryUrl: 'https://example.com/a' }]]);
});

test('writes a permission of a site for every secondary origin', async () => {
  const { settings, calls } = setUp();
  await settings.setPermission('https://example.com', 'sound', 'block');
  assert.deepEqual(calls, [['setSitePermission', 'https://example.com:443', '*', 'sound', 'block']]);
});

test('reads and overrides the ad blocking level of a domain', async () => {
  const { settings, calls } = setUp();
  assert.deepEqual(await settings.blockingCategories('https://example.com/'), [BLOCKING]);
  assert.equal(await settings.setBlocking('example.com', {}), true);
  assert.deepEqual(calls, [
    ['getEffectiveBlockingCategories', 'https://example.com/'],
    ['overrideBlockingCategoryForDomain', 'ad_blocking', 'example.com', {}],
  ]);
});

test('reads the security of a tab and shows its site data', async () => {
  const { settings, calls } = setUp();
  assert.deepEqual(await settings.securityInfo(4), SECURITY);
  await settings.showSiteData(4);
  assert.deepEqual(calls, [['getSecurityInfo', 4], ['showSiteDataDialog', 4]]);
});

test('reads the site data of a tab', async () => {
  const { settings, calls } = setUp();
  assert.deepEqual(await settings.siteData(4), SITE_DATA);
  assert.deepEqual(calls, [['getSiteData', 4]]);
});

test('clears the cookies and site data of an origin', async () => {
  const { settings, calls } = setUp();
  assert.equal(settings.canClearSiteData(), true);
  await settings.clearSiteData('https://example.com');
  assert.deepEqual(calls, [['browsingData.remove', { origins: ['https://example.com'] }, SITE_DATA_TYPES]]);
});

test('cannot clear the site data without the browsing data api', async () => {
  const { settings } = setUp(undefined, false);
  assert.equal(settings.canClearSiteData(), false);
  await assert.rejects(settings.clearSiteData('https://example.com'), /browsingData\.remove is not available/);
});

test('reports the missing site data api', async () => {
  const vivaldi = vivaldiOf(() => undefined);
  const permissions = vivaldi.sitePermissions as { getSiteData?: unknown };
  delete permissions.getSiteData;
  const settings = new BrowserSiteSettings(undefined, vivaldi);
  await assert.rejects(settings.siteData(4), /getSiteData is not available/);
});

test('lists the domains with an ad blocking level of their own', async () => {
  const { settings, calls } = setUp();
  assert.deepEqual(await settings.blockingExceptions(), [EXCEPTION]);
  assert.deepEqual(calls, [['getAllBlockingCategoryOverrides', 'ad_blocking']]);
});

test('removes the ad blocking level of a domain without a category', async () => {
  const { settings, calls } = setUp();
  assert.equal(await settings.removeBlocking('example.com'), true);
  assert.deepEqual(calls, [['overrideBlockingCategoryForDomain', 'ad_blocking', 'example.com']]);
});

test('builds the address of the settings page of a site', () => {
  assert.equal(
    setUp().settings.siteSettingsUrl('https://example.com'),
    'chrome-extension://vivaldi/components/settings/settings.html?path=privacy&site=https://example.com:443',
  );
});

test('rejects the reads and writes with the last error of the api', async () => {
  const { settings } = setUp('boom');
  await assert.rejects(settings.overrides('https://example.com'), /boom/);
  await assert.rejects(settings.defaultSetting('sound', 'https://example.com/'), /boom/);
  await assert.rejects(settings.blockingCategories('https://example.com/'), /boom/);
  await assert.rejects(settings.setBlocking('example.com', {}), /boom/);
  await assert.rejects(settings.securityInfo(4), /boom/);
  await assert.rejects(settings.setPermission('https://example.com', 'javascript', 'allow'), /boom/);
  await assert.rejects(settings.showSiteData(4), /boom/);
  await assert.rejects(settings.removeBlocking('example.com'), /boom/);
  await assert.rejects(settings.blockingExceptions(), /boom/);
  await assert.rejects(settings.siteData(4), /boom/);
  await assert.rejects(settings.clearSiteData('https://example.com'), /boom/);
});

test('is not available and calls nothing without the apis', async () => {
  const settings = without();
  assert.equal(settings.available(), false);
  assert.equal(setUp().settings.available(), true);
  await assert.rejects(settings.overrides('https://example.com'), /not available/);
  await assert.rejects(settings.defaultSetting('sound', 'https://example.com/'), /not available/);
  await assert.rejects(settings.blockingCategories('https://example.com/'), /not available/);
  await assert.rejects(settings.setBlocking('example.com', {}), /not available/);
  await assert.rejects(settings.securityInfo(4), /not available/);
  await assert.rejects(settings.setPermission('https://example.com', 'sound', 'block'), /not available/);
  await assert.rejects(settings.showSiteData(4), /not available/);
  await assert.rejects(settings.removeBlocking('example.com'), /not available/);
  await assert.rejects(settings.blockingExceptions(), /not available/);
  await assert.rejects(settings.siteData(4), /not available/);
  await assert.rejects(settings.clearSiteData('https://example.com'), /not available/);
  assert.equal(settings.canClearSiteData(), false);
  assert.throws(() => settings.siteSettingsUrl('https://example.com'), /not available/);
});

test('only reads chrome.contentSettings', async () => {
  const { settings, calls } = setUp();
  for (const permission of ['javascript', 'popups', 'sound'] as const) {
    await settings.defaultSetting(permission, 'https://example.com/');
    await settings.setPermission('https://example.com', permission, 'block');
  }
  await settings.setBlocking('example.com', {});
  const ofContentSettings = calls.map(([name]) => String(name)).filter((name) => name.includes('.'));
  assert.deepEqual(ofContentSettings, ['javascript.get', 'popups.get', 'sound.get']);
});
