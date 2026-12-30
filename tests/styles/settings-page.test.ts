import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const COLOR = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;
const DRAWING = /data-vivarcdi-window/;
const MOTION = /\b(?:transition|animation|scroll-behavior)[\w-]*:/;
const STILL = '@media (prefers-reduced-motion: no-preference)';

interface Rule {
  readonly selector: string;
  readonly body: string;
}

const compiled = (): string => sass.compile(`${STYLES}settings-page.scss`).css;
const rulesOf = (css: string): Rule[] => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));
const bodyOf = (wanted: string): string => rulesOf(compiled()).filter(({ selector }) => selector.split(/,\s*/).includes(wanted)).map(({ body }) => body).join('\n');
const own = (body: string): string => body.replace(/url\("[^"]*"\)/g, '').replace(/box-shadow:[^;]*;/g, '');

test('takes its colors from the properties of the page', () => {
  const css = compiled();
  assert.doesNotMatch(css, /var\(--color/, 'the variables of Vivaldi do not reach the page');
  assert.doesNotMatch(css, /prefers-color-scheme/, 'light and dark come from the window');
  for (const { selector, body } of rulesOf(css).filter((rule) => !DRAWING.test(rule.selector))) {
    assert.doesNotMatch(own(body), COLOR, `${selector} sets no color of its own`);
  }
  assert.match(bodyOf('html'), /background: var\(--page-ground\)/);
  assert.match(bodyOf('#settings-main'), /background: var\(--page-panel\)/);
  assert.match(bodyOf('[data-vivarcdi-switch][aria-checked=true]'), /background: var\(--page-highlight\)/);
});

test('stays hidden until it has its colors', () => {
  assert.match(bodyOf('html:not([data-vivarcdi-colors]) body'), /visibility: hidden/);
});

test('keeps the tabs in view while the panel scrolls', () => {
  assert.match(bodyOf('body'), /height: 100vh/);
  assert.match(bodyOf('body'), /overflow: hidden/);
  assert.match(bodyOf('#settings-main'), /overflow-y: auto/);
});

test('hides what the search filters out', () => {
  assert.match(bodyOf('#settings-main [data-vivarcdi-filtered]'), /display: none !important/);
});

test('the settings page keeps still with reduced motion', () => {
  const css = compiled();
  assert.equal(css.split(STILL).length, 2, 'the motion is in one block');
  const [still = '', moving = ''] = css.split(STILL);
  assert.doesNotMatch(still, MOTION, 'nothing moves outside the block');
  assert.match(moving, MOTION);
});
