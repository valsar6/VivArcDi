import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const css = (): string => sass.compile(`${STYLES}folders.scss`).css;

test('draws the folder and link minus as the same badge', () => {
  const tokens = readFileSync(`${STYLES}_tokens.scss`, 'utf8');
  const source = readFileSync(`${STYLES}folders.scss`, 'utf8');
  assert.match(tokens, /\$minus-badge-size: 24px/);
  assert.match(tokens, /\$minus-badge-radius: 5px/);
  assert.ok(source.includes('@use \'minus\''));
  assert.ok(source.includes('@include minus-badge'));
  const badge = /\[data-vivarcdi-folders\][^{]*\.vivarcdi-folders-minus \{([^}]*)\}/.exec(css())?.[1] ?? '';
  assert.match(badge, /width: 24px;/);
  assert.match(badge, /border-radius: 5px;/);
  assert.equal(/background-color:/.test(badge), false);
  assert.equal(/\[data-vivarcdi-link-close\]/.test(css()), false);
  assert.equal(css().includes('\\00d7'), false);
});

test('shows the link row minus only while the row is hovered', () => {
  const cssText = css();
  assert.match(cssText, /\[data-vivarcdi-link-open\]:hover \[data-vivarcdi-link-minus\][^{]*\{[^}]*opacity: 1/);
  assert.equal(/\[data-vivarcdi-link-active\] \[data-vivarcdi-link-minus\]/.test(cssText), false);
});

test('shows the folder row minus only while the row is hovered', () => {
  assert.match(css(), /\[data-vivarcdi-folder-unload\]:hover \[data-vivarcdi-folder-minus\][^{]*\{[^}]*opacity: 1/);
});

test('shows the folder and link minus badges only while the buttons are hovered', () => {
  const cssText = css();
  const badge = /\[data-vivarcdi-folders\][^{]*\.vivarcdi-folders-minus:hover \{([^}]*)\}/.exec(cssText)?.[1] ?? '';
  assert.match(badge, /background-color: color-mix\(/);
  const dash = /\[data-vivarcdi-folders\][^{]*\.vivarcdi-folders-minus:hover::before \{([^}]*)\}/.exec(cssText)?.[1] ?? '';
  assert.match(dash, /background-color: color-mix\(/);
});

test('removes the dot from an open link row', () => {
  const tokens = readFileSync(`${STYLES}_tokens.scss`, 'utf8');
  assert.equal(/::after/.test(css()), false);
  assert.equal(tokens.includes('$folders-dot-size'), false);
});

test('indents each level by the folder indent', () => {
  const tokens = readFileSync(`${STYLES}_tokens.scss`, 'utf8');
  assert.match(tokens, /\$folders-indent: 14px;/);
  assert.match(css(), /padding-inline-start: calc\(\d+px \+ var\(--vivarcdi-depth, 0\) \* 14px\)/);
});

test('draws a nested folder without a transition under reduced motion', () => {
  const reduced = /@media \(prefers-reduced-motion: reduce\) \{([\s\S]*)\}\s*$/m.exec(css())?.[1] ?? '';
  assert.match(reduced, /\[data-vivarcdi-entering\][^{]*\{[^}]*animation: none/);
  assert.match(reduced, /\[data-vivarcdi-leaving\][^{]*\{[^}]*display: none/);
});

test('draws the symbol of a folder on the front of its icon', () => {
  const tokens = readFileSync(`${STYLES}_tokens.scss`, 'utf8');
  assert.match(tokens, /\$folders-glyph-size: 10px;/);
  const glyph = /\.vivarcdi-folders-folder-glyph \{([^}]*)\}/.exec(css())?.[1] ?? '';
  assert.match(glyph, /position: absolute;/);
  assert.match(glyph, /inset: 0;/);
  assert.equal(/transform/.test(glyph), false);
  assert.match(css(), /\.vivarcdi-folders-folder-glyph svg \{[^}]*width: 10px;/);
});

const SECTION = '#browser[data-vivarcdi-active] [data-vivarcdi-folders]';
const ABOUT_200_MS = { least: 150, most: 250 };

function declarationsOf(cssText: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|\\n|, )${escaped}(?:,[^{]*)? \\{([^}]*)\\}`).exec(cssText)?.[1] ?? '';
}

const baseCss = (): string => sass.compile(`${STYLES}base.scss`).css;

test('keeps the folders section outside the window drag region', () => {
  const host = declarationsOf(baseCss(), '#browser[data-vivarcdi-active] :is([data-vivarcdi-anchor], [data-vivarcdi-preview])');
  assert.match(host, /-webkit-app-region: no-drag;/);
  assert.match(declarationsOf(css(), `${SECTION} > [role]`), /-webkit-app-region: no-drag;/);
  assert.equal(/-webkit-app-region: drag/.test(css()), false);
});

test('keeps the folders section in the width of the tab bar and cuts long titles with an ellipsis', () => {
  const anchor = declarationsOf(baseCss(), '#browser[data-vivarcdi-active]:is(.tabs-left, .tabs-right) [data-vivarcdi-anchor]');
  assert.match(anchor, /width: 100%;/);
  assert.match(anchor, /max-width: 100%;/);
  assert.match(anchor, /contain: inline-size;/);
  const section = declarationsOf(css(), SECTION);
  assert.match(section, /max-width: 100%;/);
  assert.match(section, /box-sizing: border-box;/);
  assert.match(section, /overflow: hidden auto;/);
  const title = declarationsOf(css(), `${SECTION} .vivarcdi-folders-title`);
  assert.match(title, /min-width: 0;/);
  assert.match(title, /overflow: hidden;/);
  assert.match(title, /text-overflow: ellipsis;/);
  assert.match(title, /white-space: nowrap;/);
});

test('changes the folder icon and slides the rows in or out in about 200 ms', () => {
  const cssText = css();
  const closed = declarationsOf(cssText, `${SECTION} .vivarcdi-folders-folder-icon`);
  const open = declarationsOf(cssText, `${SECTION} [data-vivarcdi-open] .vivarcdi-folders-folder-icon`);
  const mask = (declarations: string): string => /mask(?:-image)?: (url\([^)]*\))/.exec(declarations)?.[1] ?? '';
  assert.notEqual(mask(open), '');
  assert.notEqual(mask(open), mask(closed));
  const duration = (kind: 'entering' | 'leaving', keyframes: string): number =>
    Number(new RegExp(`animation: ${keyframes} (\\d+)ms`).exec(declarationsOf(cssText, `${SECTION} > [data-vivarcdi-${kind}]`))?.[1]);
  for (const milliseconds of [duration('entering', 'vivarcdi-folders-in'), duration('leaving', 'vivarcdi-folders-out')]) {
    assert.ok(milliseconds >= ABOUT_200_MS.least && milliseconds <= ABOUT_200_MS.most, `${milliseconds} ms`);
  }
  for (const keyframes of ['vivarcdi-folders-in', 'vivarcdi-folders-out']) {
    const body = new RegExp(`@keyframes ${keyframes} \\{([\\s\\S]*?\\n\\})(?:\\n|$)`).exec(cssText)?.[1] ?? '';
    assert.match(body, /height:/);
    assert.match(body, /opacity:/);
  }
});
