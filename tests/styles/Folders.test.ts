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
