import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const SHEET = 'single-column.scss';
const COLUMN = '#browser[data-vivarcdi-single-column]:has(#tabs-tabbar-container:is(.left, .right) [data-vivarcdi-library])';
const CONTAINER = `${COLUMN} #panels-container`;
const FLOATING = `${CONTAINER}.overlay.expanded`;
const DOCKED_REGION = `${CONTAINER}.expanded:not(.overlay) #ui-region-panel`;
const MENU = '[data-vivarcdi-bottom-menu]';
const FOOTER = '[data-vivarcdi-library-footer]';
const ITEM = `${MENU} button[data-vivarcdi-menu-item]`;
const VARIABLES = ['--colorFg', '--colorFgFaded', '--colorBgIntense', '--colorBorder', '--colorHighlightBg'];

interface Rule {
  selectors: string[];
  body: string;
}

const compiled = (): string => sass.compile(`${STYLES}${SHEET}`).css;
const rules = (): Rule[] =>
  [...compiled().matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, list, body]) => ({
    selectors: (list ?? '').split(/,\n/).map((selector) => selector.trim()),
    body: body ?? '',
  }));

function bodyOf(selector: string): string {
  const found = rules().filter((rule) => rule.selectors.includes(selector));
  assert.ok(found.length > 0, `${selector} has a rule`);
  return found.map((rule) => rule.body).join('\n');
}

function declares(selector: string, declarations: string[]): void {
  const body = bodyOf(selector);
  for (const declaration of declarations) {
    assert.ok(body.includes(`${declaration};`), `${selector} declares ${declaration}`);
  }
}

const isOwn = (selector: string): boolean => selector.includes(MENU) || selector.includes(FOOTER);

test('the panel bar is hidden and its panels still show', () => {
  declares(`${COLUMN} #panels #switch`, ['display: none !important']);
  for (const state of ['.icons', '.overlay']) {
    declares(`${CONTAINER}${state}`, ['width: 0 !important', 'min-width: 0 !important', 'border: 0 !important']);
  }
  declares(DOCKED_REGION, ['min-width: 100% !important', 'max-width: 100% !important']);
  declares(`${FLOATING} #ui-region-panel`, [
    'min-width: calc(100% + var(--controlsWidth)) !important',
    'max-width: calc(100% + var(--controlsWidth)) !important',
    'align-self: flex-start !important',
  ]);
  declares(`${FLOATING}.left .panel-group`, ['left: 0 !important', 'box-sizing: content-box !important', 'padding-right: var(--controlsWidth) !important']);
  declares(`${FLOATING}.right .panel-group`, ['right: 0 !important', 'box-sizing: content-box !important', 'padding-left: var(--controlsWidth) !important']);
  for (const part of ['#ui-region-panel', '#panels > .SlideBar']) {
    declares(`${FLOATING}.right ${part}`, ['margin-left: calc(-1 * var(--controlsWidth)) !important']);
  }

  const vivaldi = rules().filter((rule) => !rule.selectors.every(isOwn));
  assert.ok(vivaldi.length > 0);
  for (const { selectors, body } of vivaldi) {
    for (const selector of selectors) {
      assert.ok(selector.startsWith(`${COLUMN} `), `${selector} applies only with a usable Library button`);
      assert.doesNotMatch(selector, /\.panel(?![\w-])/, `${selector} leaves the panel itself alone`);
    }
    if (/display:\s*none/.test(body)) {
      assert.deepEqual(selectors, [`${COLUMN} #panels #switch`]);
    }
  }
  assert.equal(rules().some((rule) => rule.selectors.includes(`${CONTAINER}.expanded`)), false, 'Vivaldi keeps the width of an open panel');
});

test('draws the bottom menus with the theme variables', () => {
  const css = compiled();
  for (const name of VARIABLES) {
    assert.match(css, new RegExp(`var\\(${name},\\s*[^)]+\\)`), `${name} is read with a fallback`);
  }
  assert.doesNotMatch(css, /var\(--color\w+\)/);
  declares(MENU, ['position: fixed', 'z-index: 75', 'overflow-y: auto']);
  assert.match(bodyOf(`${ITEM}:focus-visible`), /outline: 2px solid var\(--colorHighlightBg,/);
  assert.match(bodyOf(`${ITEM}[aria-checked=true]`), /background: color-mix/);
  assert.match(bodyOf(`${ITEM}[aria-checked=true]::after`), /mask: url\(/);
  declares(`${ITEM}[aria-disabled=true]`, ['opacity: 0.45', 'cursor: default']);
  assert.doesNotMatch(bodyOf(`${ITEM}[aria-disabled=true]`), /pointer-events/, 'the reason stays readable on hover');
});

test('gives the Library button the look of the archive icon', () => {
  const footer = '#browser[data-vivarcdi-active] [data-vivarcdi-library-footer]';
  const archive = sass.compile(`${STYLES}today.scss`).css;
  const blocks = (css: string, selector: string): string[] =>
    ['', ' button', ' button svg', ' button:focus-visible'].map((part) => {
      const start = css.indexOf(`${selector}${part} {`);
      assert.ok(start >= 0, `${selector}${part} has a rule`);
      return css.slice(css.indexOf('{', start), css.indexOf('}', start));
    });

  assert.ok(blocks(compiled(), footer)[0]?.includes('-webkit-app-region: no-drag'), 'the Library footer is not a drag region');
  const look = (css: string, selector: string): string[] => blocks(css, selector).map((block) => block.replace(/ {2}-webkit-app-region: no-drag;\n/, ''));
  assert.deepEqual(look(compiled(), footer), look(archive, footer.replace('library', 'archive')));
});
