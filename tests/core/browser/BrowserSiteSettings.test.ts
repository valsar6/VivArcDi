import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BrowserSiteSettings } from '../../../src/core/browser/BrowserSiteSettings.js';
import type {
  EffectiveBlocking,
  SecurityInfo,
  SiteChromeHost,
  SiteOverride,
  VivaldiSiteHost,
} from '../../../src/core/browser/BrowserSiteSettings.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SilentSink } from '../../loader/fakes.js';

const OVERRIDE: SiteOverride = { origin: 'https://example.com:443', permission: 'javascript', setting: 'block' };

const BLOCKING: EffectiveBlocking = { group: 'ad_blocking', selected_category: { blocking_category: 'ad_blocking_1' } };

const SECURITY: SecurityInfo = {
  connectionStatus: 'encrypted',
  identityStatus: 'cert',
  issuerName: 'Issuer',
  isSecure: true,
  safeBrowsingStatus: 'none',
};

interface Setup {
  settings: BrowserSiteSettings;
  calls: unknown[][];
  sink: SilentSink;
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
    },
    contentBlocking: {
      getEffectiveBlockingCategories: (url, callback) =>
        record('getEffectiveBlockingCategories', [url], [BLOCKING], callback),
      overrideBlockingCategoryForDomain: (group, domain, category, callback) =>
        record('overrideBlockingCategoryForDomain', [group, domain, category], true, callback),
    },
  };
}

function setUp(lastError?: string): Setup {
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
  };
  const sink = new SilentSink();
  const settings = new BrowserSiteSettings(chromeApi, vivaldiOf(record), new Logger('test', sink));
  return { settings, calls, sink };
}

const without = (): BrowserSiteSettings => new BrowserSiteSettings(undefined, undefined, new Logger('test', new SilentSink()));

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

test('writes a permission of a site for every secondary origin', () => {
  const { settings, calls, sink } = setUp();
  settings.setPermission('https://example.com', 'sound', 'block');
  assert.deepEqual(calls, [['setSitePermission', 'https://example.com:443', '*', 'sound', 'block']]);
  assert.deepEqual(sink.lines, []);
});

test('logs a permission write that the api refuses', () => {
  const { settings, sink } = setUp('boom');
  settings.setPermission('https://example.com', 'javascript', 'allow');
  assert.deepEqual(sink.lines, [['warn', '[test]', 'could not change the setting javascript', 'boom']]);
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
  settings.showSiteData(4);
  assert.deepEqual(calls, [['getSecurityInfo', 4], ['showSiteDataDialog', 4]]);
});

test('logs site data that cannot be shown', () => {
  const { settings, sink } = setUp('boom');
  settings.showSiteData(4);
  assert.deepEqual(sink.lines, [['warn', '[test]', 'could not show the site data', 'boom']]);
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
  assert.throws(() => settings.setPermission('https://example.com', 'sound', 'block'), /not available/);
  assert.throws(() => settings.showSiteData(4), /not available/);
  assert.throws(() => settings.siteSettingsUrl('https://example.com'), /not available/);
});

test('only reads chrome.contentSettings', async () => {
  const { settings, calls } = setUp();
  for (const permission of ['javascript', 'popups', 'sound'] as const) {
    await settings.defaultSetting(permission, 'https://example.com/');
    settings.setPermission('https://example.com', permission, 'block');
  }
  await settings.setBlocking('example.com', {});
  const ofContentSettings = calls.map(([name]) => String(name)).filter((name) => name.includes('.'));
  assert.deepEqual(ofContentSettings, ['javascript.get', 'popups.get', 'sound.get']);
});
