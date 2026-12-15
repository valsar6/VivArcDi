import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SelectorCatalog } from '../../src/core/dom/SelectorCatalog.js';
import { DiskLoader, FakeLoader } from './fakes.js';
import { Markup } from './Markup.js';

const EXTENSION_WEBVIEW = '<webview src="chrome-extension://fixtureextensionid/popup.html"></webview>';
const SITE_INFO_POPUP = '<div class="SiteInfo button-popup button-popup-right button-popup-pos-below"></div>';
const POPUP_OF_83 = Markup.parse(
  `<div id="browser">${SITE_INFO_POPUP}<div class="extension-popup top">${EXTENSION_WEBVIEW}</div></div>`,
);
const POPUP_OF_84 = Markup.parse(
  `<div id="browser">${SITE_INFO_POPUP}<div class="button-popup button-popup-pos-below button-popup-detachable button-popup-sized-to-content">${EXTENSION_WEBVIEW}</div></div>`,
);
const EXTENSION_POPUP_OF_84 = 'div.button-popup.button-popup-pos-below.button-popup-detachable.button-popup-sized-to-content';
const EXTENSION_POPUP_SELECTOR_OF_83 = '#browser > div.extension-popup';
const EXTENSION_POPUP_SELECTOR_OF_83_LATER = '#browser > div.button-popup:has(> webview[src^="chrome-extension://"])';

test('bestMatch picks the exact major.minor', () => {
  assert.equal(SelectorCatalog.bestMatch(['8.0', '8.1', '8.2'], '8.1.3740.12'), '8.1');
});

test('bestMatch falls back to the newest older catalog', () => {
  assert.equal(SelectorCatalog.bestMatch(['7.9', '8.1'], '8.3.1.1'), '8.1');
});

test('bestMatch sorts versions numerically', () => {
  assert.equal(SelectorCatalog.bestMatch(['8.9', '8.10'], '8.10.1'), '8.10');
});

test('bestMatch returns null when every catalog is newer', () => {
  assert.equal(SelectorCatalog.bestMatch(['8.1'], '7.5.1.1'), null);
});

test('bestMatch uses the newest catalog for an unknown version', () => {
  assert.equal(SelectorCatalog.bestMatch(['8.0', '8.1'], 'unknown'), '8.1');
});

test('load reads the matching selector file', async () => {
  const loader = new FakeLoader({
    'selectors/index.json': { versions: ['8.1'] },
    'selectors/8.1.json': { browser: '#browser' },
  });
  const catalog = await SelectorCatalog.load(loader, '8.1.3740.12');
  assert.equal(catalog.version, '8.1');
  assert.equal(catalog.get('browser'), '#browser');
});

test('get throws for an undefined selector', () => {
  const catalog = new SelectorCatalog({}, '8.1');
  assert.throws(() => catalog.get('missing'), /not defined/);
});

test('get records the names it does not define', () => {
  const catalog = new SelectorCatalog({}, '8.1');
  assert.throws(() => catalog.get('missing'), /not defined/);
  assert.throws(() => catalog.get('missing'), /not defined/);
  assert.equal(catalog.has('other'), false);
  assert.deepEqual(catalog.undefinedNames, ['missing']);
});

test('standsInFor tells an older catalog from a matching one', () => {
  const catalog = new SelectorCatalog({}, '8.1');
  assert.equal(catalog.standsInFor('8.3.1.1'), true);
  assert.equal(catalog.standsInFor('unknown'), true);
  assert.equal(catalog.standsInFor('8.1.3740.12'), false);
  assert.equal(new SelectorCatalog({}, null).standsInFor('8.3.1.1'), false);
});

test('defines on Vivaldi 8.3 every selector of the 8.1 catalog', async () => {
  const version = '8.3.4191.47';
  const loader = new DiskLoader('src');
  const catalog = await SelectorCatalog.load(loader, version);
  const names = Object.keys(JSON.parse(await readFile('src/selectors/8.1.json', 'utf8')) as Record<string, string>);
  assert.deepEqual(
    names.filter((name) => !catalog.has(name)),
    [],
  );
  const index = await loader.json<{ versions: string[] }>('selectors/index.json');
  assert.equal(catalog.standsInFor(version), !index.versions.includes('8.3'));
});

test('the 8.3 catalog finds both extension popup DOMs of Vivaldi 8.3', async () => {
  const catalog = await SelectorCatalog.load(new DiskLoader('src'), '8.3.4191.57');
  assert.equal(catalog.version, '8.3');
  const [older, newer] = catalog.get('extensionPopup').split(', ');
  assert.equal(older, EXTENSION_POPUP_SELECTOR_OF_83);
  assert.equal(newer, EXTENSION_POPUP_SELECTOR_OF_83_LATER);
  assert.deepEqual(POPUP_OF_83.matches(older ?? ''), ['div.extension-popup.top']);
  assert.deepEqual(POPUP_OF_84.matches(newer ?? ''), [EXTENSION_POPUP_OF_84]);
});

test('the 8.3 catalog keeps the older 8.3 extension popup', async () => {
  const catalog = await SelectorCatalog.load(new DiskLoader('src'), '8.3.4191.52');
  assert.equal(catalog.version, '8.3');
  assert.deepEqual(POPUP_OF_83.matches(catalog.get('extensionPopup').split(', ')[0] ?? ''), ['div.extension-popup.top']);
});

test('the 8.4 catalog finds the extension popup of Vivaldi 8.4', async () => {
  const catalog = await SelectorCatalog.load(new DiskLoader('src'), '8.4.4254.33');
  assert.equal(catalog.version, '8.4');
  assert.deepEqual(POPUP_OF_84.matches(catalog.get('extensionPopup')), [EXTENSION_POPUP_OF_84]);
  const stable = await SelectorCatalog.load(new DiskLoader('src'), '8.3.4191.57');
  assert.deepEqual(POPUP_OF_84.matches(stable.get('extensionPopup').split(', ')[1] ?? ''), [EXTENSION_POPUP_OF_84]);
});

test('the 8.4 catalog defines every selector of the 8.1 catalog', async () => {
  const read = async (version: string): Promise<Record<string, string>> =>
    JSON.parse(await readFile(`src/selectors/${version}.json`, 'utf8')) as Record<string, string>;
  const [older, newer] = await Promise.all([read('8.1'), read('8.4')]);
  assert.deepEqual(Object.keys(newer), Object.keys(older));
  assert.deepEqual(Object.keys(older).filter((name) => older[name] !== newer[name]), ['extensionPopup']);
});
