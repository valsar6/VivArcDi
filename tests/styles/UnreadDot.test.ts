import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const compiled = (name: string): string => sass.compile(`${STYLES}${name}`).css;
const selectorsOf = (css: string): string[] =>
  [...css.matchAll(/([^{}]+)\{/g)].flatMap((match) => (match[1] ?? '').split(',').map((part) => part.trim()));

test('the unread dot style applies only to a marked tile', () => {
  const css = compiled('unread-dot.scss');
  const selectors = selectorsOf(css);
  assert.ok(selectors.length > 0);
  for (const selector of selectors) {
    assert.ok(selector.includes('[data-vivarcdi-unread]'), selector);
    assert.ok(selector.includes('[data-vivarcdi-tile]'), selector);
  }
  assert.match(css, /::after \{[^}]*background-color: var\(--colorHighlightBg, #3159ab\);/);
  assert.match(css, /::after \{[^}]*pointer-events: none;/);
});
