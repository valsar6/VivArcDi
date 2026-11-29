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
const CLIPPERS = /#tabs-container|#main|\.inner/;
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
  rules()
    .filter(({ selector }) => !selector.endsWith(COPY_LINK))
    .forEach(({ selector, body }) => assert.equal(/display: none/.test(body), false, selector));
});

test('address actions give the focused button an outline', () => {
  const focus = rules().find(({ selector }) => selector.endsWith('button:focus-visible'));
  assert.ok(focus, 'the focused button has a rule');
  assert.match(focus.body, /outline: [^;]*solid/);
});

test('popup open releases the sidebar overflow only with has button-popup', () => {
  const release = rules().find(({ selector }) => selector.includes(':has(') && selector.includes('.button-popup'));
  assert.ok(release, 'a has button-popup rule exists');
  assert.ok(release.selector.startsWith(ROOT), release.selector);
  assert.match(release.body, /overflow: visible/);
  assert.equal(/overflow-[xy]/.test(release.body), false);
  rules()
    .filter(({ selector, body }) => CLIPPERS.test(selector) && /overflow: visible/.test(body))
    .forEach(({ selector }) => assert.ok(selector.includes(':has('), selector));
});

test('no popup keeps the tab list scroll rule', () => {
  const scroll = [...columnScroll().matchAll(/^([^\s@}][^{]*)\{([^}]*)\}/gm)].find(
    ([, selector]) => (selector ?? '').trim().endsWith('#tabs-container[data-vivarcdi-column-scroll]')
  );
  assert.ok(scroll, 'the column scroll rule exists');
  assert.match(scroll[2] ?? '', /overflow: hidden auto/);
  [...columnScroll().matchAll(/^([^\s@}][^{]*)\{/gm)]
    .map(([, selector]) => (selector ?? '').trim())
    .filter((selector) => selector.includes('.button-popup'))
    .forEach((selector) => {
      assert.ok(selector.includes('tabs-hover-expand'), selector);
      assert.ok(selector.includes(':not(:has('), selector);
    });
  rules()
    .filter(({ selector }) => /#tabs-container/.test(selector))
    .forEach(({ selector }) => assert.ok(selector.includes(':has('), selector));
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
