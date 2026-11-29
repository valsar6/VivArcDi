import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';
import { GROUP_IDS } from '../../src/settings/FeatureGroups.js';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const VARIABLES = ['--colorFg', '--colorBg', '--colorBgIntense', '--colorHighlightBg', '--colorBorder'];
const SWATCH = '[data-vivarcdi-theme';
const PALETTE = '[data-vivarcdi-group';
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
  assert.ok(rules.some(({ selector, body }) => selector.includes('[data-vivarcdi-switch]') && /var\(--color\w+,/.test(body)), 'the switch reads Vivaldi variables');
  for (const { selector, body } of rules) {
    if (!selector.includes(SWATCH) && !selector.includes(PALETTE)) {
      assert.doesNotMatch(withoutFallbacks(body), COLOR, `${selector} sets no color of its own`);
    }
  }
});

test("styles the switch and the group card from Vivaldi's variables", () => {
  const css = compiled();
  const rules = rulesOf(css);
  const bodyOf = (...selectors: string[]): string => rules.filter(({ selector }) => selectors.includes(selector)).map(({ body }) => body).join('\n');

  assert.doesNotMatch(css, /checkbox/, 'no checkbox is styled');
  const off = bodyOf('[data-vivarcdi-switch]');
  const on = bodyOf('[data-vivarcdi-switch][aria-checked=true]', "[data-vivarcdi-switch][aria-checked='true']");
  const knob = bodyOf('[data-vivarcdi-switch] [data-vivarcdi-knob]');
  const group = bodyOf('[data-vivarcdi-settings-card]');
  assert.match(off, /border-radius/, 'the off switch is a rounded track');
  assert.match(off, /var\(--color(?:Border|Fg|Bg\w*),/, 'the off track takes its color from a Vivaldi variable');
  assert.match(on, /var\(--colorHighlightBg,/, 'the on switch takes the accent color');
  assert.match(knob, /var\(--color\w+,/, 'the knob takes its color from a Vivaldi variable');
  assert.match(css, /\[data-vivarcdi-switch\]\[aria-checked=(?:'true'|true)\]\s+\[data-vivarcdi-knob\]\s*\{[^}]*transform/, 'the knob moves when on');
  assert.match(group, /border-radius/, 'the group card is rounded');
  assert.match(group, /var\(--color(?:BgIntense|Bg),/, 'the group card has a Vivaldi background');
  assert.match(bodyOf('[data-vivarcdi-row] + [data-vivarcdi-row]'), /border-top[^;]*var\(--colorBorder,/, 'a separator sits between two rows');
  assert.match(bodyOf('[data-vivarcdi-feature-icon]'), /border-radius/, 'the feature icon is a rounded square');
  const palette = GROUP_IDS.map((id) => bodyOf(`[data-vivarcdi-group=${id}]`, `[data-vivarcdi-group='${id}']`).match(/background:\s*([^;]+)/)?.[1]);
  assert.ok(palette.every((color) => color !== undefined), 'every group has a color');
  assert.equal(new Set(palette).size, GROUP_IDS.length, 'two groups never share a color');
  for (const { selector, body } of rules.filter(({ selector: name }) => /vivarcdi-(?:switch|row|settings-card|feature-icon)/.test(name))) {
    assert.doesNotMatch(withoutFallbacks(body), COLOR, `${selector} sets no color of its own`);
  }
});

test('keeps the navigation in view and scrolls only the content', () => {
  const rules = rulesOf(compiled());
  const bodyOf = (selector: string): string => rules.filter((rule) => rule.selector === selector).map(({ body }) => body).join('\n');

  assert.match(bodyOf('body'), /height:\s*100vh/, 'the page is as tall as the window');
  assert.match(bodyOf('body'), /overflow:\s*hidden/, 'the page itself does not scroll');
  assert.match(bodyOf('#settings-main'), /overflow-y:\s*auto/, 'the content scrolls on its own');
  assert.match(bodyOf('#settings-main'), /min-height:\s*0/, 'the content may be shorter than its sections');
  assert.doesNotMatch(bodyOf('#settings-nav'), /sticky/, 'the navigation stays by not being inside the scroll');
});
