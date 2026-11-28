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
  for (const { selector, body } of rules) {
    if (!selector.includes(SWATCH)) {
      assert.doesNotMatch(withoutFallbacks(body), COLOR, `${selector} sets no color of its own`);
    }
  }
});
