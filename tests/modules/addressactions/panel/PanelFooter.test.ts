import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PANEL_FOOTER_ATTRIBUTE, PanelFooter } from '../../../../src/modules/addressactions/panel/PanelFooter.js';
import { PanelIcons } from '../../../../src/modules/addressactions/panel/PanelIcons.js';
import {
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
const item = ({ slot }: SectionSetup, id: string): PanelNode => found(slot, `button[data-vivarcdi-item="${id}"]`);
const items = ({ slot }: SectionSetup): Array<string | null> =>
  slot.querySelectorAll('button[data-vivarcdi-item]').map((node) => node.getAttribute('data-vivarcdi-item'));

test('footer shows its menu', async () => {
  const setup = await filled();
  assert.equal(more(setup).parent?.parent, setup.slot);
  assert.equal(more(setup).getAttribute('type'), 'button');
  assert.equal(more(setup).getAttribute('aria-label'), PANEL_TEXTS.more);
  assert.equal(more(setup).getAttribute('aria-expanded'), 'false');
  assert.equal(more(setup).innerHTML, PanelIcons.more);

  more(setup).click();
  const menu = found(setup.slot, '[data-vivarcdi-panel-menu="more"]');
  assert.equal(menu.parent, more(setup).parent);
  assert.deepEqual(items(setup), ['site-data', 'all-settings']);
  assert.equal(item(setup, 'site-data').getAttribute('aria-label'), PANEL_ITEMS['site-data']);
  assert.equal(item(setup, 'all-settings').getAttribute('aria-label'), PANEL_ITEMS['all-settings']);

  item(setup, 'site-data').click();
  assert.deepEqual(setup.browser.named('showSiteDataDialog'), [[TAB_ID]]);
  assert.deepEqual(items(setup), []);
  more(setup).click();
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
  assert.equal(item(setup, 'site-data').getAttribute('aria-disabled'), null);
  assert.equal(item(setup, 'all-settings').getAttribute('aria-disabled'), 'true');
  assert.equal(item(setup, 'all-settings').getAttribute('title'), PANEL_REASONS.noOrigin);
  item(setup, 'all-settings').click();
  await settle();
  assert.deepEqual(setup.created, []);
});

test('without an active tab both items are off', async () => {
  const setup = await filled({ noTab: true });
  more(setup).click();
  assert.equal(item(setup, 'site-data').getAttribute('title'), PANEL_REASONS.noOrigin);
  assert.equal(item(setup, 'all-settings').getAttribute('title'), PANEL_REASONS.noOrigin);
});

test('the more button waits for the tab', async () => {
  const setup = start();
  more(setup).click();
  assert.deepEqual(items(setup), []);
});

test('site data that cannot be shown is logged', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.missing = true) });
  assert.equal(more(setup).getAttribute('aria-disabled'), null);
  more(setup).click();
  item(setup, 'site-data').click();
  await settle();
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
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message),
    ['could not open the site settings'],
  );
});

test('the panel footer marks itself', async () => {
  const setup = await filled();
  const bar = setup.slot.children.find((child) => child.querySelector('button[data-vivarcdi-more]') !== null);
  assert.ok(bar);
  assert.equal(bar.hasAttribute(PANEL_FOOTER_ATTRIBUTE), true);
});
