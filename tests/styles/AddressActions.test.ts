import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const ROOT = '#browser[data-vivarcdi-active]';
const NATIVE_ICON = '.SiteInfoButton';
const source = (): string => readFileSync(`${STYLES}address-actions.scss`, 'utf8');
const compiled = (): string => sass.compile(`${STYLES}address-actions.scss`).css;
const rules = (): Array<{ selector: string; body: string }> =>
  [...compiled().matchAll(/^([^\s@}][^{]*)\{([^}]*)\}/gm)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));

test('address actions stylesheet has no literal color', () => {
  const colors = [/#[0-9a-fA-F]{3,8}\b/, /\brgba?\(/, /\bhsla?\(/, /\b(?:white|black|red|green|blue|gray|grey)\b/];
  const text = source().replace(/#\{[^}]*\}/g, '');
  colors.forEach((color) => assert.equal(color.test(text), false, `${color} found in address-actions.scss`));
});

test('address actions rules all start from the root', () => {
  const list = rules();
  assert.ok(list.length > 0);
  list.forEach(({ selector }) => assert.ok(selector.startsWith(ROOT), selector));
});

test('address actions collapse the native icon and keep its popup visible', () => {
  const collapse = rules().find(({ selector }) => selector.endsWith(NATIVE_ICON));
  assert.ok(collapse, 'the native icon has a rule');
  assert.match(collapse.body, /width: 0/);
  assert.match(collapse.body, /visibility: hidden/);
  assert.equal(/overflow: hidden/.test(collapse.body), false);
  assert.equal(/opacity/.test(collapse.body), false);
  const popup = rules().find(({ selector }) => selector.endsWith(`${NATIVE_ICON} .button-popup`));
  assert.ok(popup, 'the popup has a rule');
  assert.match(popup.body, /visibility: visible/);
  rules().forEach(({ selector, body }) => assert.equal(/display: none/.test(body), false, selector));
});

test('address actions give the focused button an outline', () => {
  const focus = rules().find(({ selector }) => selector.endsWith('button:focus-visible'));
  assert.ok(focus, 'the focused button has a rule');
  assert.match(focus.body, /outline: [^;]*solid/);
});
