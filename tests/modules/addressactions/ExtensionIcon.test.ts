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
  assert.equal(ExtensionIcon.url({ id: 'abc', badgeIcon: '' }, 32), 'chrome://extension-icon/abc/32/2');
  assert.equal(ExtensionIcon.url({ id: 'abc', badgeIcon: `${ACTION}" onerror="x` }, 32), 'chrome://extension-icon/abc/32/2');
});
