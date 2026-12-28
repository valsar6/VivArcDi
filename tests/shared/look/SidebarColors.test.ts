import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { GRADIENT_ATTRIBUTE, LOOK_ATTRIBUTE, PALETTE_ATTRIBUTE } from '../../../src/shared/look/LookMarks.js';
import { Palettes } from '../../../src/shared/look/Palettes.js';
import type { Palette } from '../../../src/shared/look/Palettes.js';
import { SidebarColors } from '../../../src/shared/look/SidebarColors.js';
import { asDocument, asElement } from '../../core/dom.js';
import { LookDocument, installObserver } from './fakes.js';
import type { LookBrowser } from './fakes.js';

const BASE = Palettes.byName('arclight');
const FLAT = Palettes.byName('sky');
const SPACE: Palette = { name: 'space', space: '#112233', pill: '#445566', ink: '#f2f2f2', gradient: { angle: 180, stops: ['#112233', '#112233'] }, grain: 'url("data:grain")' };

let uninstall: () => void;
beforeEach(() => (uninstall = installObserver()));
afterEach(() => uninstall());

function setUp(): { colors: SidebarColors; browser: LookBrowser; document: LookDocument } {
  const document = new LookDocument();
  return { document, browser: document.browser, colors: SidebarColors.of(asDocument(document), asElement(document.browser)) };
}

test('every module of a window shares the same colors', () => {
  const { document, browser, colors } = setUp();
  assert.equal(SidebarColors.of(asDocument(document), asElement(browser)), colors);
});

test('the override replaces the base and gives it back', () => {
  const { browser, colors } = setUp();
  colors.setBase(BASE);
  colors.setOverride(SPACE);
  assert.equal(colors.shown, SPACE);
  assert.equal(browser.getAttribute(PALETTE_ATTRIBUTE), 'space');
  assert.equal(browser.properties.get('--vivarcdi-gradient'), 'linear-gradient(180deg, #112233, #112233)');
  assert.equal(browser.properties.get('--vivarcdi-grain'), 'url("data:grain")');
  colors.setOverride(null);
  assert.equal(browser.getAttribute(PALETTE_ATTRIBUTE), 'arclight');
  assert.equal(browser.properties.has('--vivarcdi-grain'), false);
});

test('nothing is painted while there is no base', () => {
  const { browser, colors } = setUp();
  colors.setOverride(SPACE);
  assert.equal(colors.shown, null);
  assert.equal(browser.hasAttribute(LOOK_ATTRIBUTE), false);
  assert.equal(browser.properties.size, 0);
  colors.setBase(BASE);
  assert.equal(browser.properties.get('--vivarcdi-space'), '#112233');
  colors.setBase(null);
  assert.equal(browser.hasAttribute(GRADIENT_ATTRIBUTE), false);
  assert.equal(browser.properties.size, 0);
});

test('the override survives a change of the base', () => {
  const { browser, colors } = setUp();
  colors.setBase(BASE);
  colors.setOverride(SPACE);
  colors.setBase(FLAT);
  assert.equal(browser.properties.get('--vivarcdi-space'), '#112233');
  colors.setOverride(null);
  assert.equal(browser.properties.get('--vivarcdi-space'), FLAT.space);
  assert.equal(browser.hasAttribute(GRADIENT_ATTRIBUTE), false);
});

test('only what differs is written', () => {
  const { browser, colors } = setUp();
  colors.setBase(BASE);
  colors.setOverride(SPACE);
  const written: string[] = [];
  const original = browser.style.setProperty;
  browser.style.setProperty = (name: string, value: string): Map<string, string> => {
    written.push(name);
    return original(name, value);
  };
  colors.setOverride({ ...SPACE });
  assert.deepEqual(written, []);
  colors.setOverride({ ...SPACE, pill: '#778899' });
  assert.deepEqual(written, ['--vivarcdi-pill']);
});
