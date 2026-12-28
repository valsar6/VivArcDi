import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ExtensionIcon } from '../../../src/modules/addressactions/ExtensionIcon.js';

const ACTION = 'data:image/png;base64,iVBORw0KGgo=';
const declared = (...sizes: number[]): { id: string; icons: Array<{ size: number; url: string }> } => ({
  id: 'abc',
  icons: sizes.map((size) => ({ size, url: `chrome://extension-icon/abc/${size}/0` })),
});

test('extension icons match the closest declared size', () => {
  assert.equal(ExtensionIcon.url(declared(128), 32), 'chrome://extension-icon/abc/32/1');
  assert.equal(ExtensionIcon.url(declared(16, 32, 48), 32), 'chrome://extension-icon/abc/32/1');
  assert.equal(ExtensionIcon.url(declared(16), 32), 'chrome://extension-icon/abc/32/2');
  assert.equal(
    ExtensionIcon.srcset(declared(48), 32),
    'chrome://extension-icon/abc/32/1 1x, chrome://extension-icon/abc/64/2 2x',
  );
});

test('an extension that declares no icon shows the icon of its action', () => {
  assert.equal(ExtensionIcon.url({ id: 'abc', icons: [], badgeIcon: ACTION }, 32), ACTION);
  assert.equal(ExtensionIcon.url({ id: 'abc', badgeIcon: ACTION }, 32), ACTION);
  assert.equal(ExtensionIcon.url({ ...declared(128), badgeIcon: ACTION }, 32), 'chrome://extension-icon/abc/32/1');
});

test('an extension without any icon is told apart', () => {
  assert.equal(ExtensionIcon.exists(declared(16)), true);
  assert.equal(ExtensionIcon.exists({ id: 'abc', badgeIcon: ACTION }), true);
  assert.equal(ExtensionIcon.exists({ id: 'abc', icons: [], badgeIcon: '' }), false);
  assert.equal(ExtensionIcon.exists({ id: 'abc', badgeIcon: `${ACTION}" onerror="x` }), false);
});

test('the island is drawn in the color of the text with thicker lines when small', () => {
  assert.match(ExtensionIcon.island(24), /width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.5"/);
  assert.match(ExtensionIcon.island(16), /width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"/);
});
