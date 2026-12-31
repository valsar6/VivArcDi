import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PANEL_FOOTER_ATTRIBUTE, PanelFooter } from '../../../../src/modules/addressactions/panel/PanelFooter.js';
import { PanelIcons } from '../../../../src/modules/addressactions/panel/PanelIcons.js';
import {
  PANEL_FAILURES,
  PANEL_ITEMS,
  PANEL_REASONS,
  PANEL_TEXTS,
} from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { found, settle, startSection, TAB_ID } from './settingsFakes.js';
import type { SectionOptions, SectionSetup } from './settingsFakes.js';
import type { PanelNode } from './fakes.js';

const SETTINGS_URL =
  'chrome-extension://vivaldi/components/settings/settings.html?path=privacy&site=https://example.com:443';

const start = (options: SectionOptions = {}): SectionSetup =>
  startSection((host, parts) => new PanelFooter(host, parts), options);

async function filled(options: SectionOptions = {}): Promise<SectionSetup> {
  const setup = start(options);
  await settle();
  return setup;
}

const more = ({ slot }: SectionSetup): PanelNode => found(slot, 'button[data-vivarcdi-more]');
const siteData = ({ slot }: SectionSetup): PanelNode => found(slot, 'button[data-vivarcdi-site-data]');
const item = ({ slot }: SectionSetup, id: string): PanelNode => found(slot, `button[data-vivarcdi-item="${id}"]`);
const items = ({ slot }: SectionSetup): Array<string | null> =>
  slot.querySelectorAll('button[data-vivarcdi-item]').map((node) => node.getAttribute('data-vivarcdi-item'));

test('footer shows cookies and the menu', async () => {
  const setup = await filled();
  assert.equal(siteData(setup).parent?.parent, setup.slot);
  assert.equal(siteData(setup).getAttribute('aria-label'), PANEL_TEXTS.siteData);
  assert.equal(siteData(setup).children[0]?.textContent, PANEL_TEXTS.siteData);
  assert.equal(more(setup).getAttribute('type'), 'button');
  assert.equal(more(setup).getAttribute('aria-label'), PANEL_TEXTS.more);
  assert.equal(more(setup).getAttribute('aria-expanded'), 'false');
  assert.equal(more(setup).innerHTML, PanelIcons.more);

  siteData(setup).click();
  assert.deepEqual(setup.browser.named('showSiteDataDialog'), [[TAB_ID]]);

  more(setup).click();
  const menu = found(setup.slot, '[data-vivarcdi-panel-menu="more"]');
  assert.equal(menu.parent, more(setup).parent);
  assert.deepEqual(items(setup), ['all-settings']);
  assert.equal(item(setup, 'all-settings').getAttribute('aria-label'), PANEL_ITEMS['all-settings']);
  item(setup, 'all-settings').click();
  await settle();
  assert.deepEqual(setup.created, [SETTINGS_URL]);
  assert.deepEqual(setup.closes, []);
  assert.deepEqual(setup.logger.errors, []);
});

test('a second click on the more button closes its menu', async () => {
  const setup = await filled();
  more(setup).click();
  more(setup).click();
  assert.deepEqual(items(setup), []);
});

test('a local page has no settings page of a site', async () => {
  const setup = await filled({ url: 'file:///tmp/a.html' });
  more(setup).click();
  assert.equal(siteData(setup).getAttribute('aria-disabled'), null);
  assert.equal(item(setup, 'all-settings').getAttribute('aria-disabled'), 'true');
  assert.equal(item(setup, 'all-settings').getAttribute('title'), PANEL_REASONS.noOrigin);
  item(setup, 'all-settings').click();
  await settle();
  assert.deepEqual(setup.created, []);
});

test('without an active tab both controls are off and say why', async () => {
  const setup = await filled({ noTab: true });
  siteData(setup).click();
  more(setup).click();
  assert.equal(siteData(setup).getAttribute('title'), PANEL_REASONS.noOrigin);
  assert.equal(item(setup, 'all-settings').getAttribute('title'), PANEL_REASONS.noOrigin);
  assert.equal(found(setup.slot, '[data-vivarcdi-reason]').textContent, PANEL_REASONS.noOrigin);
  assert.deepEqual(setup.browser.named('showSiteDataDialog'), []);
});

test('the footer buttons wait for the tab', async () => {
  const setup = start();
  more(setup).click();
  siteData(setup).click();
  assert.deepEqual(items(setup), []);
  assert.deepEqual(setup.browser.named('showSiteDataDialog'), []);
});

test('site data that cannot be shown is told and logged', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.missing = true) });
  assert.equal(siteData(setup).getAttribute('aria-disabled'), null);
  siteData(setup).click();
  await settle();
  assert.equal(setup.status(), PANEL_FAILURES.siteData);
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message),
    ['could not show the site data'],
  );
});

test('a settings page that does not open is logged', async () => {
  const setup = await filled({ tabsFail: true });
  more(setup).click();
  item(setup, 'all-settings').click();
  await settle();
  assert.equal(setup.status(), PANEL_FAILURES.siteSettings);
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message),
    ['could not open the site settings'],
  );
});

test('cookies and site data opens our dialog on Linux', async () => {
  const linux = await filled({ platform: 'Linux x86_64' });
  assert.equal(linux.root.querySelector('[data-vivarcdi-site-data-dialog]'), null);
  siteData(linux).click();
  await settle();
  assert.ok(linux.root.querySelector('[data-vivarcdi-site-data-dialog]'));
  assert.deepEqual(linux.browser.named('showSiteDataDialog'), []);
  siteData(linux).click();
  assert.equal(linux.root.querySelector('[data-vivarcdi-site-data-dialog]'), null);
  assert.deepEqual(linux.browser.named('showSiteDataDialog'), []);

  const local = await filled({ platform: 'Linux x86_64', url: 'file:///tmp/a.html' });
  siteData(local).click();
  await settle();
  assert.equal(local.status(), PANEL_REASONS.noOrigin);
  assert.equal(local.root.querySelector('[data-vivarcdi-site-data-dialog]'), null);
  assert.deepEqual(local.browser.named('showSiteDataDialog'), []);
  assert.deepEqual(local.browser.named('getSiteData'), []);

  const mac = await filled({ platform: 'MacIntel' });
  siteData(mac).click();
  await settle();
  assert.deepEqual(mac.browser.named('showSiteDataDialog'), [[TAB_ID]]);
  assert.equal(mac.root.querySelector('[data-vivarcdi-site-data-dialog]'), null);
});

test('the panel footer marks itself', async () => {
  const setup = await filled();
  const bar = setup.slot.children.find((child) => child.querySelector('button[data-vivarcdi-more]') !== null);
  assert.ok(bar);
  assert.equal(bar.hasAttribute(PANEL_FOOTER_ATTRIBUTE), true);
});
