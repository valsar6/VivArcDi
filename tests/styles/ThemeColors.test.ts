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

const FOCUS_RINGS: Record<string, string[]> = {
  'address-actions.scss': ['0', '0'],
  'settings-button.scss': ['-2px', '-2px', '2px', '-2px'],
  'settings-page.scss': ['2px'],
  'single-column.scss': ['-2px', '-2px'],
  'space-theme.scss': ['2px'],
  'today.scss': ['-2px'],
};

test('every highlight focus ring comes from the shared ring', () => {
  for (const name of sources().filter((file) => file !== '_focus-ring.scss')) {
    const widths = [...read(name).matchAll(/outline:\s*(\S+) solid \$highlight;/g)].map(([, width]) => width);
    assert.deepEqual(widths.filter((width) => width !== '1px' && width !== '2.5px'), [], `${name} draws no focus ring of its own`);
  }
  const rings = stylesheets().flatMap((name) => {
    const offsets = [...compiled(name).matchAll(/outline: 2px solid var\(--(?:colorHighlightBg, #3159ab|page-highlight)\);\s*outline-offset: ([^;]+);/g)].map(([, offset]) => offset);
    return offsets.length > 0 ? [[name, offsets]] : [];
  });
  assert.deepEqual(Object.fromEntries(rings), FOCUS_RINGS);
});

const SURFACES: Array<[string, string, string]> = [
  ['base.scss', '8px', '$menu-shadow'],
  ['live-folders.scss', '8px', '$menu-shadow'],
  ['today.scss', '12px', '$preview-shadow'],
  ['folder-preview.scss', '12px', '$preview-shadow'],
  ['space-theme.scss', '12px', '$preview-shadow'],
  ['icon-picker.scss', '12px', '$picker-shadow'],
];

function compiledShadow(token: string): string {
  const css = sass.compileString(`@use 'tokens' as *; .probe { box-shadow: ${token}; }`, { loadPaths: [STYLES] }).css;
  return /box-shadow: ([^;]+);/.exec(css)?.[1] ?? '';
}

function surfaceSelector(name: string): string {
  const source = read(name);
  const selector = /#\{\$root\} #\{(\$[\w-]+)\} \{\n(?: {2}--[^\n]+\n)*\n? {2}@include floating-surface\(/.exec(source)?.[1];
  assert.ok(selector !== undefined, `${name} uses the shared surface`);
  const definition = [source, read('_tokens.scss')].map((text) => text.split(`\n${selector}: '`)[1]?.split("';")[0]).find(Boolean);
  assert.ok(definition !== undefined, `${name}: ${selector} is defined`);
  return definition;
}

test('the floating panels share one surface', () => {
  for (const [name, radius, shadow] of SURFACES) {
    const selector = surfaceSelector(name);
    const rule = compiled(name).split('}').find((text) => text.includes(`${selector} {`) && text.includes('position: fixed;')) ?? '';
    for (const line of [
      'position: fixed;',
      'box-sizing: border-box;',
      `border-radius: ${radius};`,
      'background-color: var(--colorBg, #fff);',
      `box-shadow: ${compiledShadow(shadow)};`,
      'color: var(--colorFg, #212121);',
    ]) {
      assert.equal(rule.split(`\n  ${line}`).length, 2, `${name}: ${selector} has ${line} once`);
    }
  }
});
