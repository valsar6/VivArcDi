import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const VARIABLES = ['--colorFg', '--colorBg', '--colorBgIntense', '--colorHighlightBg', '--colorBorder'];
const SWATCH = '[data-vivarcdi-theme';
const COLOR = /#[0-9a-f]{3,8}\b|\brgba?\(|\bhsla?\(/i;

interface Rule {
  selector: string;
  body: string;
}

const compiled = (): string => sass.compile(`${STYLES}settings-page.scss`).css;
const rulesOf = (css: string): Rule[] => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));
const withoutFallbacks = (body: string): string => body.replace(/var\(--[\w-]+,\s*[^()]*\)/g, 'var()');

test("takes its colors from Vivaldi's variables", () => {
  const css = compiled();
  const rules = rulesOf(css);

  assert.ok(rules.length > 0, 'the stylesheet has a rule');
  assert.doesNotMatch(css, /prefers-color-scheme/, 'light and dark come from the variables, not from a media query');
  for (const name of VARIABLES) {
    assert.match(css, new RegExp(`var\\(${name},\\s*[^)]+\\)`), `${name} is read with a fallback`);
  }
  assert.doesNotMatch(css, /var\(--(?:color\w+)\)/, 'every Vivaldi variable has a fallback');
  assert.ok(rules.some(({ selector, body }) => selector.includes('.vivarcdi-switch') && /var\(--color\w+,/.test(body)), 'the switch reads Vivaldi variables');
  for (const { selector, body } of rules) {
    if (!selector.includes(SWATCH)) {
      assert.doesNotMatch(withoutFallbacks(body), COLOR, `${selector} sets no color of its own`);
    }
  }
});

test("styles the switch and the group card from Vivaldi's variables", () => {
  const css = compiled();
  const rules = rulesOf(css);
  const bodyOf = (...selectors: string[]): string => rules.filter(({ selector }) => selectors.includes(selector)).map(({ body }) => body).join('\n');

  assert.doesNotMatch(css, /checkbox/, 'no checkbox is styled');
  const off = bodyOf('.vivarcdi-switch');
  const on = bodyOf('.vivarcdi-switch[aria-checked=true]', ".vivarcdi-switch[aria-checked='true']");
  const knob = bodyOf('.vivarcdi-switch .knob');
  const group = bodyOf('.vivarcdi-card-group');
  assert.match(off, /border-radius/, 'the off switch is a rounded track');
  assert.match(off, /var\(--color(?:Border|Fg|Bg\w*),/, 'the off track takes its color from a Vivaldi variable');
  assert.match(on, /var\(--colorHighlightBg,/, 'the on switch takes the accent color');
  assert.match(knob, /var\(--color\w+,/, 'the knob takes its color from a Vivaldi variable');
  assert.match(css, /\.vivarcdi-switch\[aria-checked=(?:'true'|true)\]\s+\.knob\s*\{[^}]*transform/, 'the knob moves when on');
  assert.match(group, /border-radius/, 'the group card is rounded');
  assert.match(group, /var\(--color(?:BgIntense|Bg),/, 'the group card has a Vivaldi background');
  assert.match(bodyOf('.vivarcdi-row + .vivarcdi-row'), /border-top[^;]*var\(--colorBorder,/, 'a separator sits between two rows');
  assert.match(bodyOf('.vivarcdi-feature-icon'), /border-radius/, 'the feature icon is a rounded square');
  for (const { selector, body } of rules.filter(({ selector: name }) => /vivarcdi-(?:switch|row|card-group|feature-icon)/.test(name))) {
    assert.doesNotMatch(withoutFallbacks(body), COLOR, `${selector} sets no color of its own`);
  }
});
