import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PanelFooter } from '../../../../src/modules/addressactions/panel/PanelFooter.js';
import type { SectionOptions, SectionSetup } from './settingsFakes.js';
import { found, settle, startSection, TAB_ID } from './settingsFakes.js';
import type { PanelNode } from './fakes.js';

const LINUX = 'Linux x86_64';
const ORIGIN = 'https://example.com';
const SITE_DATA_PAGE = 'vivaldi://settings/content/siteData';
const DATA_TYPES = {
  cookies: true,
  localStorage: true,
  indexedDB: true,
  cacheStorage: true,
  serviceWorkers: true,
  fileSystems: true,
  webSQL: true,
};

const start = (options: SectionOptions = {}): SectionSetup =>
  startSection((host, parts) => new PanelFooter(host, parts), { platform: LINUX, ...options });

const footerButton = ({ slot }: SectionSetup): PanelNode => found(slot, 'button[data-vivarcdi-site-data]');
const openDialog = ({ root }: SectionSetup): PanelNode | null => root.querySelector('[data-vivarcdi-site-data-dialog]');

function dialogNode(setup: SectionSetup): PanelNode {
  const node = openDialog(setup);
  assert.ok(node, 'the dialog is open');
  return node;
}

const inside = (setup: SectionSetup, selector: string): PanelNode => found(dialogNode(setup), selector);
const back = (setup: SectionSetup): PanelNode => inside(setup, 'button[data-vivarcdi-site-data-back]');
const host = (setup: SectionSetup): PanelNode => inside(setup, '[data-vivarcdi-site-data-host]');
const reason = (setup: SectionSetup): PanelNode => inside(setup, '[data-vivarcdi-site-data-reason]');
const status = (setup: SectionSetup): PanelNode => inside(setup, '[data-vivarcdi-site-data-status]');
const clear = (setup: SectionSetup): PanelNode => inside(setup, 'button[data-vivarcdi-site-data-clear]');
const all = (setup: SectionSetup): PanelNode => inside(setup, 'button[data-vivarcdi-site-data-all]');
const row = (setup: SectionSetup, name: 'cookies' | 'storages'): PanelNode =>
  inside(setup, `[data-vivarcdi-site-data-row="${name}"]`);
const count = (setup: SectionSetup, name: 'cookies' | 'storages'): PanelNode =>
  found(row(setup, name), '[data-vivarcdi-site-data-count]');
const countText = (setup: SectionSetup, name: 'cookies' | 'storages'): string =>
  count(setup, name).textContent ?? '';
const buttonText = (button: PanelNode): string => button.children[0]?.textContent ?? '';

async function opened(options: SectionOptions = {}): Promise<SectionSetup> {
  const setup = start(options);
  await settle();
  footerButton(setup).click();
  return setup;
}

async function loaded(options: SectionOptions = {}): Promise<SectionSetup> {
  const setup = await opened(options);
  await settle();
  return setup;
}

const emptySummary = {
  cookieCount: 0,
  storageCount: 0,
  totalSize: 0,
  thirdPartyCookiesAllowed: true,
  cookieSetting: 'allow' as const,
};

test('site data dialog shows the cookies and storages of the site', async () => {
  const setup = start();
  await settle();
  footerButton(setup).click();
  const overlay = dialogNode(setup);
  assert.equal(overlay.parent, setup.root);
  assert.equal(overlay.getAttribute('role'), 'group');
  assert.equal(overlay.getAttribute('aria-label'), 'Cookies and site data');
  assert.equal(overlay.querySelector('h2')?.textContent, 'Cookies and site data');
  assert.equal(back(setup).tagName, 'button');
  assert.equal(back(setup).getAttribute('aria-label'), 'Back');
  assert.equal(back(setup).getAttribute('title'), 'Back');
  assert.equal(host(setup).textContent, 'example.com');
  assert.deepEqual(setup.browser.named('getSiteData'), [[TAB_ID]]);
  assert.equal(row(setup, 'cookies').getAttribute('data-vivarcdi-site-data-row'), 'cookies');
  assert.equal(row(setup, 'cookies').children[1]?.textContent, 'Cookies');
  assert.equal(row(setup, 'storages').children[1]?.textContent, 'Storages');
  assert.equal(countText(setup, 'cookies'), '…');
  assert.equal(countText(setup, 'storages'), '…');
  assert.equal(clear(setup).tagName, 'button');
  assert.equal(clear(setup).getAttribute('aria-label'), 'Clear site data');
  assert.equal(clear(setup).getAttribute('aria-disabled'), 'true');
  assert.equal(buttonText(clear(setup)), 'Clear site data');
  assert.equal(reason(setup).textContent, 'Reading the site data…');
  assert.equal(reason(setup).hasAttribute('hidden'), false);
  assert.equal(clear(setup).getAttribute('aria-describedby'), reason(setup).getAttribute('id'));
  assert.equal(status(setup).getAttribute('role'), 'status');
  assert.equal(status(setup).textContent, '');
  assert.equal(all(setup).tagName, 'button');
  assert.equal(all(setup).getAttribute('aria-label'), 'All site data');
  assert.equal(buttonText(all(setup)), 'All site data');
  assert.equal(all(setup).parent?.getAttribute('data-vivarcdi-site-data-actions'), '');

  await settle();
  assert.equal(countText(setup, 'cookies'), '3');
  assert.equal(countText(setup, 'storages'), '2');
  assert.equal(clear(setup).getAttribute('aria-disabled'), null);
  assert.equal(reason(setup).textContent, '');
  assert.equal(reason(setup).hasAttribute('hidden'), true);
  assert.equal(clear(setup).getAttribute('aria-describedby'), null);
  assert.equal(status(setup).textContent, '');

  const empty = await loaded({ prepare: (browser) => void (browser.summary = emptySummary) });
  assert.equal(countText(empty, 'cookies'), '0');
  assert.equal(countText(empty, 'storages'), '0');
  assert.equal(clear(empty).getAttribute('aria-disabled'), 'true');
  assert.equal(reason(empty).textContent, 'Nothing stored for this site.');
  assert.equal(reason(empty).hasAttribute('hidden'), false);
  assert.equal(clear(empty).getAttribute('aria-describedby'), reason(empty).getAttribute('id'));

  const failed = await loaded({ prepare: (browser) => void (browser.readFails = true) });
  assert.equal(status(failed).textContent, 'Could not read the site data');
  assert.equal(status(failed).getAttribute('data-vivarcdi-site-data-status'), 'failed');
  assert.deepEqual(failed.logger.errors.map(([message]) => message), ['could not read the site data']);
  assert.equal(clear(failed).getAttribute('aria-disabled'), 'true');
  assert.equal(reason(failed).textContent, 'Could not read the site data');
  assert.equal(reason(failed).hasAttribute('hidden'), false);
  assert.equal(clear(failed).getAttribute('aria-describedby'), reason(failed).getAttribute('id'));
});

test('clear removes the data of the site', async () => {
  const setup = await loaded();
  assert.equal(setup.browser.named('getSiteData').length, 1);
  clear(setup).focus();
  assert.equal(setup.document.activeElement, clear(setup));
  clear(setup).click();
  assert.equal(setup.browser.named('browsingData.remove').length, 1);
  assert.equal(clear(setup).getAttribute('aria-disabled'), 'true');
  assert.equal(clear(setup).getAttribute('aria-label'), 'Clearing…');
  assert.equal(buttonText(clear(setup)), 'Clearing…');
  clear(setup).click();
  assert.equal(setup.browser.named('browsingData.remove').length, 1);

  await settle();
  assert.deepEqual(setup.browser.named('browsingData.remove'), [[{ origins: [ORIGIN] }, DATA_TYPES]]);
  assert.deepEqual(setup.reloaded, [TAB_ID]);
  assert.equal(countText(setup, 'cookies'), '0');
  assert.equal(countText(setup, 'storages'), '0');
  assert.equal(status(setup).textContent, 'Site data cleared');
  assert.equal(status(setup).getAttribute('data-vivarcdi-site-data-status'), 'cleared');
  assert.equal(clear(setup).getAttribute('aria-disabled'), 'true');
  assert.equal(clear(setup).getAttribute('aria-label'), 'Clear site data');
  assert.equal(buttonText(clear(setup)), 'Clear site data');
  assert.equal(reason(setup).textContent, 'Nothing stored for this site.');
  assert.equal(reason(setup).hasAttribute('hidden'), false);
  assert.equal(setup.document.activeElement, back(setup));
  assert.deepEqual(setup.logger.errors, []);

  const failed = await loaded({ prepare: (browser) => void (browser.clearFails = true) });
  clear(failed).click();
  await settle();
  assert.equal(status(failed).textContent, 'Could not clear the site data');
  assert.equal(status(failed).getAttribute('data-vivarcdi-site-data-status'), 'failed');
  assert.deepEqual(failed.logger.errors.map(([message]) => message), ['could not clear the site data']);
  assert.deepEqual(failed.reloaded, []);
  assert.equal(countText(failed, 'cookies'), '3');
  assert.equal(countText(failed, 'storages'), '2');
  assert.equal(clear(failed).getAttribute('aria-disabled'), null);
  assert.equal(clear(failed).getAttribute('aria-label'), 'Clear site data');
  clear(failed).click();
  await settle();
  assert.equal(failed.browser.named('browsingData.remove').length, 2);

  const missing = await loaded({ prepare: (browser) => void (browser.hasBrowsingData = false) });
  assert.equal(clear(missing).getAttribute('aria-disabled'), 'true');
  assert.equal(reason(missing).textContent, 'Not available in this Vivaldi');
  assert.equal(reason(missing).hasAttribute('hidden'), false);
  clear(missing).click();
  await settle();
  assert.deepEqual(missing.browser.named('browsingData.remove'), []);
  assert.equal(status(missing).textContent, '');

  const unloadable = await loaded({ reloadFails: true });
  clear(unloadable).click();
  await settle();
  assert.equal(status(unloadable).textContent, 'Site data cleared');
  assert.equal(status(unloadable).getAttribute('data-vivarcdi-site-data-status'), 'cleared');
  assert.equal(countText(unloadable, 'cookies'), '0');
  assert.equal(countText(unloadable, 'storages'), '0');
  assert.deepEqual(unloadable.reloaded, []);
  assert.deepEqual(unloadable.logger.errors.map(([message]) => message), [
    'could not reload the page after clearing the site data',
  ]);
});

test("all site data opens Vivaldi's on-device site data page", async () => {
  const setup = await loaded();
  all(setup).click();
  await settle();
  assert.deepEqual(setup.created, [SITE_DATA_PAGE]);
  assert.equal(status(setup).textContent, '');
  assert.ok(openDialog(setup));

  const failed = await loaded({ tabsFail: true });
  all(failed).click();
  await settle();
  assert.deepEqual(failed.created, []);
  assert.equal(status(failed).textContent, 'Could not open the site settings');
  assert.equal(status(failed).getAttribute('data-vivarcdi-site-data-status'), 'failed');
  assert.deepEqual(failed.logger.errors.map(([message]) => message), ['could not open the site settings']);
});

test('escape closes the site data dialog first', async () => {
  const setup = await loaded();
  assert.equal(setup.document.activeElement, back(setup));

  back(setup).click();
  assert.equal(openDialog(setup), null);
  assert.equal(setup.document.activeElement, footerButton(setup));
  assert.deepEqual(setup.closes, []);

  footerButton(setup).click();
  await settle();
  assert.equal(setup.document.activeElement, back(setup));
  assert.equal(setup.section.dismissInner?.(), true);
  assert.equal(openDialog(setup), null);
  assert.equal(setup.document.activeElement, footerButton(setup));
  assert.deepEqual(setup.closes, []);
  assert.equal(setup.section.dismissInner?.(), false);

  footerButton(setup).click();
  await settle();
  assert.ok(openDialog(setup));
  footerButton(setup).click();
  assert.equal(openDialog(setup), null);
  assert.equal(setup.document.activeElement, footerButton(setup));
  assert.deepEqual(setup.closes, []);
});
