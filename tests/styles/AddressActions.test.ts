import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const ROOT = '#browser[data-vivarcdi-active]';
const NATIVE_ICON = '.SiteInfoButton';
const NARROW = '#tabs-tabbar-container.narrow';
const COPY_LINK = '[data-vivarcdi-address-action=copyLink]';
const source = (): string => readFileSync(`${STYLES}address-actions.scss`, 'utf8');
const compiled = (): string => sass.compile(`${STYLES}address-actions.scss`).css;
const columnScroll = (): string => sass.compile(`${STYLES}column-scroll.scss`).css;
const rulesOf = (css: string): Array<{ selector: string; body: string }> =>
  [...css.matchAll(/^([^\s@}][^{]*)\{([^}]*)\}/gm)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));
const rules = (): Array<{ selector: string; body: string }> => rulesOf(compiled());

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
  rules()
    .filter(({ selector }) => !selector.endsWith(COPY_LINK))
    .forEach(({ selector, body }) => assert.equal(/display: none/.test(body), false, selector));
});

test('address actions give the focused button an outline', () => {
  const focus = rules().find(({ selector }) => selector.endsWith('button:focus-visible'));
  assert.ok(focus, 'the focused button has a rule');
  assert.match(focus.body, /outline: [^;]*solid/);
});

test('no popup rule changes the overflow of the sidebar ancestors', () => {
  const ancestors = /#tabs-container|div\.inner|\.inner|#main/;
  rules()
    .filter(({ selector }) => ancestors.test(selector))
    .forEach(({ selector, body }) => assert.equal(/overflow/.test(body), false, selector));
  rulesOf(columnScroll())
    .filter(({ selector }) => selector.includes('.button-popup'))
    .forEach(({ selector }) => assert.fail(selector));
  const scroll = rulesOf(columnScroll()).find(({ selector }) => selector.endsWith('#tabs-container[data-vivarcdi-column-scroll]'));
  assert.ok(scroll, 'the column scroll rule exists');
  assert.match(scroll.body, /overflow: hidden auto/);
  assert.equal(readFileSync(`${STYLES}_tokens.scss`, 'utf8').includes('popup-clippers'), false);
});

test('floating popup rule fixes the popup and clears its margin', () => {
  const floating = rules().filter(({ selector }) => selector.includes('data-vivarcdi-floating'));
  assert.equal(floating.length, 1);
  const [rule] = floating;
  assert.ok(rule);
  assert.ok(rule.selector.startsWith(ROOT), rule.selector);
  assert.ok(rule.selector.includes('.UrlBar-AddressField .button-popup'), rule.selector);
  assert.match(rule.body, /position: fixed/);
  assert.match(rule.body, /margin-left: 0/);
  for (const side of ['top', 'left', 'width']) {
    assert.match(rule.body, new RegExp(`(?:^|\\s)${side}: var\\(--vivarcdi-popup-${side}\\)`));
  }
});

test('narrow address field shows only the site controls button inside the field', () => {
  const narrow = rules().filter(({ selector }) => selector.includes(NARROW));
  const copy = narrow.find(({ selector }) => selector.endsWith(COPY_LINK));
  assert.ok(copy, 'the copy-link button has a narrow rule');
  assert.match(copy.body, /display: none/);
  assert.equal(narrow.some(({ selector }) => selector.includes('siteControls')), false);
  const group = narrow.find(({ selector }) => selector.endsWith('[data-vivarcdi-address-actions]'));
  assert.ok(group, 'the button group has a narrow rule');
  assert.match(group.body, /position: absolute/);
  assert.match(group.body, /inset: 0/);
  assert.match(group.body, /justify-content: center/);
  const field = narrow.find(({ selector }) => selector.endsWith('.UrlBar-AddressField'));
  assert.ok(field, 'the field has a narrow rule');
  assert.match(field.body, /position: relative/);
});

test('address actions narrow rules start from the narrow tab bar', () => {
  const narrow = rules().filter(({ selector }) => selector.includes(NARROW));
  assert.ok(narrow.length > 0);
  narrow.forEach(({ selector }) => assert.ok(selector.startsWith(`${ROOT} ${NARROW}`), selector));
});
