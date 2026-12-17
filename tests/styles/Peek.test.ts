import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const DARK_GLYPH = '#0f2129';

function hoverRule(button: string): string {
  const css = sass.compile(`${STYLES}peek.scss`).css;
  const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  const found = rules.find(([, selector]) => (selector ?? '').trim().endsWith(`.vivarcdi-peek-actions .vivarcdi-peek-${button}:hover`));
  return found?.[2] ?? '';
}

test('the open as tab button turns green with a dark glyph on hover', () => {
  const rule = hoverRule('expand');
  assert.match(rule, /background: #bfe0c8;/);
  assert.match(rule, new RegExp(`color: ${DARK_GLYPH};`));
});

test('the create split view button turns baby blue with a dark glyph on hover', () => {
  const rule = hoverRule('split');
  assert.match(rule, /background: #b8dbe8;/);
  assert.match(rule, new RegExp(`color: ${DARK_GLYPH};`));
});
