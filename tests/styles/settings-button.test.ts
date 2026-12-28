import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const SHEET = 'settings-button.scss';
const PANEL_BAR = '#panels';
const MENU = '[data-vivarcdi-bottom-menu]';
const CONTAINER = '[data-vivarcdi-settings-button]';
const OPEN = '[data-vivarcdi-settings-open]';
const CARET = '[data-vivarcdi-settings-caret]';
const CHECK = '[data-vivarcdi-wave-check]';
const POPOVER = '[data-vivarcdi-wave-popover]';
const LAYER = 95;
const VARIABLES = ['--colorFg', '--colorFgFaded', '--colorBgIntense', '--colorBorder', '--colorHighlightBg'];
const COLOR = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;

interface Rule {
  selector: string;
  body: string;
}

const source = (): string => readFileSync(`${STYLES}${SHEET}`, 'utf8');
const compiled = (): string => sass.compile(`${STYLES}${SHEET}`).css;
const rulesOf = (css: string): Rule[] => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));
const withoutFallbacks = (body: string): string => body.replace(/var\(--[\w-]+,\s*[^()]*\)/g, 'var()');
const withoutShadow = (body: string): string => body.replace(/box-shadow:\s*[^;]+;/g, '');
const bodyOf = (rules: Rule[], fragment: string): string => rules.filter(({ selector }) => selector.includes(fragment)).map(({ body }) => body).join('\n');

test("takes the button colors from Vivaldi's variables", () => {
  const css = compiled();
  const rules = rulesOf(css);

  assert.ok(rules.length > 0, 'the stylesheet has a rule');
  assert.ok(source().includes('#{$panels}'), 'the panel bar comes from the Vivaldi token');
  assert.doesNotMatch(source(), /#panels\b/, 'the Vivaldi name is never a literal');
  assert.ok(css.includes(PANEL_BAR), 'the button sits in the panel bar');
  assert.doesNotMatch(css, /prefers-color-scheme/, 'light and dark come from the variables, not from a media query');
  for (const name of VARIABLES) {
    assert.match(css, new RegExp(`var\\(${name},\\s*[^)]+\\)`), `${name} is read with a fallback`);
  }
  assert.doesNotMatch(css, /var\(--(?:color\w+)\)/, 'every Vivaldi variable has a fallback');
  for (const { selector, body } of rules) {
    assert.doesNotMatch(withoutShadow(withoutFallbacks(body)), COLOR, `${selector} takes no color of its own`);
  }
  assert.match(bodyOf(rules, OPEN), /var\(--colorFg,/, 'the button takes its ink from Vivaldi');
  assert.match(bodyOf(rules, CHECK), /var\(--colorHighlightBg,/, 'the check takes the accent color');
  const popover = rules.find(({ selector }) => selector === POPOVER);
  assert.ok(popover, 'the popover has a rule');
  assert.match(popover.body, /position: fixed/);
  assert.match(popover.body, new RegExp(`z-index: ${LAYER}`));
  assert.match(popover.body, /var\(--colorBgIntense,/);
  assert.ok(rules.some(({ selector }) => selector.startsWith(`${PANEL_BAR} ${CONTAINER}`)), 'the container is drawn in the panel bar');
  for (const mark of [CONTAINER, `${CONTAINER} ${OPEN}`, `${CONTAINER} ${CARET}`]) {
    assert.ok(rules.some(({ selector }) => selector.split(/,\n/).includes(`${MENU} ${mark}`)), `${mark} is drawn in the Library menu`);
  }
});

test('shows the caret on hover and focus and always to the keyboard', () => {
  const rules = rulesOf(compiled());
  const caret = rules.filter(({ selector }) => selector.includes(CARET));

  assert.ok(caret.length > 0, 'the caret has a rule');
  const hidden = caret.find(({ selector, body }) => selector.endsWith(CARET) && /opacity:\s*0/.test(body));
  assert.ok(hidden, 'the caret starts hidden');
  assert.doesNotMatch(hidden.body, /display:\s*none|visibility:\s*hidden|pointer-events:\s*none/, 'the caret stays in the tab order');
  for (const state of [':hover', ':focus-visible', ':focus-within']) {
    assert.ok(caret.some(({ selector, body }) => selector.includes(state) && /opacity:\s*1/.test(body)), `the caret appears on ${state}`);
  }
  assert.ok(caret.some(({ selector, body }) => selector.endsWith(`${CARET}:focus-visible`) && /outline:/.test(body)), 'the focused caret has a ring');
  assert.match(compiled(), /position: fixed/);
});
