import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { MUTED_SHARE, VivaldiInk } from '../../../src/modules/sidebarlook/VivaldiInk.js';
import { DomDocument, asDocument } from '../../core/dom.js';

const TOKENS = readFileSync(new URL('../../../src/styles/_tokens.scss', import.meta.url), 'utf8');

test('the theme ink stays when the secondary text is readable', () => {
  assert.equal(VivaldiInk.inkFor('#f5f5f5', '#383838'), null);
  assert.equal(VivaldiInk.inkFor('#363536', '#d3d9e3'), null);
});

test('a pale ink on a light space gives way to black', () => {
  assert.equal(VivaldiInk.inkFor('#ffffff', '#bbbbbb'), '#000000');
  assert.equal(VivaldiInk.inkFor('rgb(255, 255, 255)', '#bbb'), '#000000');
});

test('a dark ink on a dark space gives way to white', () => {
  assert.equal(VivaldiInk.inkFor('#1a1a1a', '#333333'), '#ffffff');
  assert.equal(VivaldiInk.inkFor('rgb(26, 26, 26)', '#333'), '#ffffff');
});

test('a space that cannot be read keeps the theme ink', () => {
  assert.equal(VivaldiInk.inkFor('', '#333333'), null);
  assert.equal(VivaldiInk.inkFor('not-a-color', '#333333'), null);
});

test('the vivaldi ink reads the computed colors of the theme', () => {
  const dom = new DomDocument();
  const colors = new Map([
    ['--colorBg', '#ffffff'],
    ['--colorFg', '#bbbbbb'],
  ]);
  dom.defaultView = { getComputedStyle: (): { getPropertyValue: (name: string) => string } => ({ getPropertyValue: (name: string): string => colors.get(name) ?? '' }) };
  const browser = dom.createElement('div');
  assert.equal(VivaldiInk.override(asDocument(dom), browser as unknown as Element), '#000000');
  colors.set('--colorFg', '#383838');
  colors.set('--colorBg', '#f5f5f5');
  assert.equal(VivaldiInk.override(asDocument(dom), browser as unknown as Element), null);
  dom.defaultView = null;
  assert.equal(VivaldiInk.override(asDocument(dom), browser as unknown as Element), null);
});

test('the muted share is the sidebar muted ink token', () => {
  const percent = MUTED_SHARE * 100;
  assert.ok(TOKENS.includes(`$sidebar-muted-ink: ${percent}%;`), `_tokens.scss should declare ${percent}%`);
});
