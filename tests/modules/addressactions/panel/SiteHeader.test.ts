import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AddressIcons } from '../../../../src/modules/addressactions/AddressIcons.js';
import { PANEL_LOGS, PANEL_TEXTS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { SiteHeader } from '../../../../src/modules/addressactions/panel/SiteHeader.js';
import { found, settle, startSection, TAB_ID } from './settingsFakes.js';
import type { SectionOptions, SectionSetup } from './settingsFakes.js';
import type { PanelNode } from './fakes.js';

async function filled(options: SectionOptions = {}): Promise<SectionSetup> {
  const setup = startSection((host, parts) => new SiteHeader(host, parts), options);
  await settle();
  return setup;
}

const lighthouse = ({ slot }: SectionSetup): PanelNode => found(slot, '[data-vivarcdi-lighthouse]');
const name = ({ slot }: SectionSetup): string => found(slot, '[data-vivarcdi-site-name]').textContent;
const state = ({ slot }: SectionSetup): PanelNode => found(slot, '[data-vivarcdi-connection]');

test('the site section shows the host and the state of the connection', async () => {
  const secure = await filled();
  assert.deepEqual(secure.browser.named('getSecurityInfo'), [[TAB_ID]]);
  assert.equal(lighthouse(secure).getAttribute('data-vivarcdi-lighthouse'), 'secure');
  assert.equal(lighthouse(secure).innerHTML, AddressIcons.info);
  assert.equal(name(secure), 'example.com');
  assert.equal(state(secure).textContent, PANEL_TEXTS.secure);
  assert.equal(state(secure).hasAttribute('hidden'), false);

  const insecure = await filled({ url: 'http://example.com/', prepare: (browser) => void (browser.secure = false) });
  assert.equal(lighthouse(insecure).getAttribute('data-vivarcdi-lighthouse'), 'insecure');
  assert.equal(lighthouse(insecure).innerHTML, AddressIcons.unlit);
  assert.equal(state(insecure).textContent, PANEL_TEXTS.notSecure);
  assert.notEqual(AddressIcons.unlit, AddressIcons.info);
});

test('a page without a web origin is named', async () => {
  const pages: Array<[string, string]> = [
    ['chrome://vivaldi-webui/startpage', PANEL_TEXTS.vivaldiPage],
    ['vivaldi://settings', PANEL_TEXTS.vivaldiPage],
    ['file:///tmp/a.html', PANEL_TEXTS.localFile],
    ['ftp://example.com/', 'ftp'],
  ];
  for (const [url, expected] of pages) {
    const setup = await filled({ url });
    assert.equal(name(setup), expected, url);
    assert.equal(lighthouse(setup).getAttribute('data-vivarcdi-lighthouse'), 'unlit', url);
    assert.equal(state(setup).hasAttribute('hidden'), true, url);
    assert.deepEqual(setup.browser.named('getSecurityInfo'), [], url);
  }
});

test('a connection that cannot be read leaves the host and is logged', async () => {
  const setup = await filled({ prepare: (browser) => void (browser.missing = true) });
  assert.equal(name(setup), 'example.com');
  assert.equal(state(setup).hasAttribute('hidden'), true);
  assert.deepEqual(
    setup.logger.errors.map(([message]) => message),
    [PANEL_LOGS.settingFailed('read', 'connection')],
  );
});

test('a site that arrives after the stop is dropped', async () => {
  const setup = startSection((host, parts) => new SiteHeader(host, parts), {});
  setup.section.stop();
  await settle();
  assert.equal(name(setup), '');
  assert.deepEqual(setup.browser.named('getSecurityInfo'), []);
});
