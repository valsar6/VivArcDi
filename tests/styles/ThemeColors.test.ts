import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const SETTINGS_PAGE = 'settings-page.scss';
const FALLBACKS: Record<string, string> = { colorFg: '#212121', colorBg: '#fff', colorHighlightBg: '#3159ab' };

const read = (name: string): string => readFileSync(`${STYLES}${name}`, 'utf8');
const compiled = (name: string): string => sass.compile(`${STYLES}${name}`).css;
const sources = (): string[] => readdirSync(STYLES).filter((name) => name.endsWith('.scss'));
const stylesheets = (): string[] => sources().filter((name) => !name.startsWith('_'));

test('only the tokens name the theme colors', () => {
  for (const name of sources().filter((file) => file !== '_tokens.scss' && file !== SETTINGS_PAGE)) {
    assert.deepEqual(read(name).match(/--color(?:Fg|Bg|HighlightBg)\b/g) ?? [], [], `${name} takes the theme colors from the tokens`);
  }
});

test('each theme color has one fallback', () => {
  for (const name of stylesheets().filter((file) => file !== SETTINGS_PAGE)) {
    const css = compiled(name);
    for (const [use, color, fallback] of css.matchAll(/var\(--(colorFg|colorBg|colorHighlightBg)\b(?:,\s*([^()]*))?\)/g)) {
      assert.equal(fallback, FALLBACKS[color ?? ''], `${name}: ${use} has the shared fallback`);
    }
    assert.doesNotMatch(css, /(?<![-\w])(?:ink|highlight)\(|\$(?:ink|surface|highlight)\b/, `${name} has no Sass name left in the CSS`);
  }
});
