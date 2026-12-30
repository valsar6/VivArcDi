import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const read = (name: string): string => readFileSync(`${STYLES}${name}`, 'utf8');
const compiled = (name: string): string => sass.compile(`${STYLES}${name}`).css;
const stylesheets = (): string[] =>
  readdirSync(STYLES).filter((name) => name.endsWith('.scss') && !name.startsWith('_'));

const TYPE_SCALE: Array<[string, string]> = [
  ['$text-hidden', '0'],
  ['$text-3xs', '10px'],
  ['$text-2xs', '11px'],
  ['$text-xs', '12px'],
  ['$text-base', '13px'],
  ['$text-md', '14px'],
  ['$text-lg', '15px'],
  ['$text-xl', '16px'],
  ['$text-2xl', '17px'],
  ['$text-3xl', '18px'],
  ['$text-4xl', '20px'],
  ['$text-5xl', '22px'],
];

const FONT_ALIASES: Array<[string, string]> = [
  ['$letter-size', '$text-lg'],
  ['$row-font-size', '$text-md'],
  ['$header-font-size', '$text-base'],
  ['$little-arc-font-size', '$text-base'],
  ['$little-arc-kbd-size', '$text-xs'],
  ['$command-bar-field-font', '$text-4xl'],
  ['$command-bar-row-font', '$text-lg'],
  ['$bottom-menu-font-size', '$text-base'],
  ['$bottom-menu-heading-size', '$text-2xs'],
  ['$dialog-title-size', '$text-lg'],
  ['$dialog-text-size', '$text-base'],
  ['$picker-cell-font-size', '$text-4xl'],
  ['$picker-heading-font-size', '$text-2xs'],
  ['$live-label-font-size', '$text-3xs'],
  ['$connect-header-font-size', '$text-base'],
  ['$connect-help-font-size', '$text-xs'],
  ['$connect-char-font-size', '$text-3xl'],
  ['$connect-status-font-size', '$text-xs'],
  ['$connect-button-font-size', '$text-base'],
  ['$toast-font-size', '$text-base'],
  ['$subtitle-font-size', '$text-2xs'],
  ['$site-controls-font-size', '$text-base'],
  ['$site-controls-secondary-font-size', '$text-xs'],
  ['$site-controls-small-font-size', '$text-2xs'],
];

const SCALE_REFERENCE = /^(?:tokens\.)?\$text-[a-z0-9-]+$/;
const SCALE_DEFINITION = /^\s*(\$[\w-]+):\s*((?:tokens\.)?\$text-[a-z0-9-]+);/gm;

function localAliases(source: string): string[] {
  return [...source.matchAll(SCALE_DEFINITION)].map(([, name]) => name ?? '');
}

function fontSizes(source: string): string[] {
  return [...source.matchAll(/font-size:\s*([^;]+);/g)].map(([, value]) => (value ?? '').trim());
}

function fontShorthands(source: string): string[] {
  return [...source.matchAll(/(?<![-\w])font:\s*([^;]+);/g)]
    .map(([, value]) => (value ?? '').trim())
    .filter((value) => value !== 'inherit');
}

const COMPONENT_TOKENS = FONT_ALIASES.map(([name]) => name);

function usesScale(value: string, aliases: string[]): boolean {
  return SCALE_REFERENCE.test(value) || COMPONENT_TOKENS.includes(value) || aliases.includes(value);
}

const ELEVATIONS: Array<[number, string]> = [
  [1, '0 1px 2px rgba(0, 0, 0, 0.12)'],
  [2, '0 0 0 1px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.1), 0 4px 12px rgba(40, 30, 60, 0.12)'],
  [3, '0 0 0 1px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.1), 0 8px 20px rgba(40, 30, 60, 0.12)'],
  [4, '0 0 0 1px rgba(0, 0, 0, 0.06), 0 1px 2px rgba(0, 0, 0, 0.1), 0 12px 32px rgba(40, 30, 60, 0.12)'],
  [5, '0 16px 40px rgba(0, 0, 0, 0.35)'],
  [6, '0 24px 64px rgba(0, 0, 0, 0.45)'],
];

const AMBIENT_BLURS = [2, 12, 20, 32, 40, 64];

const SHADOW_LEVELS: Array<[string, number]> = [
  ['$pill-shadow', 1],
  ['$little-arc-button-shadow', 1],
  ['$drag-pill-shadow', 2],
  ['$menu-shadow', 3],
  ['$address-panel-shadow', 3],
  ['$inline-editor-shadow', 3],
  ['$toast-shadow', 3],
  ['$connect-panel-shadow', 4],
  ['$site-controls-shadow', 4],
  ['$preview-shadow', 4],
  ['$picker-shadow', 4],
  ['$dialog-shadow', 5],
  ['$command-bar-shadow', 6],
  ['$peek-shadow', 6],
];

const FR4_TIERS: string[][] = [
  ['$pill-shadow', '$little-arc-button-shadow'],
  ['$drag-pill-shadow'],
  ['$menu-shadow', '$address-panel-shadow', '$inline-editor-shadow', '$toast-shadow'],
  ['$connect-panel-shadow', '$site-controls-shadow'],
  ['$preview-shadow', '$picker-shadow'],
  ['$dialog-shadow'],
  ['$command-bar-shadow', '$peek-shadow'],
];

function definitions(source: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const match of source.matchAll(/^\s*(\$[\w-]+):\s*([^;]+);/gm)) {
    const [, name, value] = match;
    if (name !== undefined && value !== undefined) {
      map.set(name, value.trim());
    }
  }
  return map;
}

const TOKEN_DEFINITIONS = definitions(read('_tokens.scss'));
const NO_ALIASES = new Map<string, string>();

function levelOf(expression: string, locals: Map<string, string>): number | undefined {
  const value = expression.trim();
  const match = /^(?:tokens\.)?\$elevation-([1-6])$/.exec(value) ?? /^(?:tokens\.)?elevation\(([1-6])(?:,|\))/.exec(value);
  const level = match?.[1];
  if (level !== undefined) {
    return Number(level);
  }
  for (const map of [locals, TOKEN_DEFINITIONS]) {
    const alias = map.get(value);
    if (alias !== undefined) {
      return levelOf(alias, NO_ALIASES);
    }
  }
  return undefined;
}

function shadowValues(source: string): string[] {
  return [...source.matchAll(/box-shadow:\s*([^;]+);|floating-surface\([^,]+,\s*([^)]+)\)/g)].map(([, value, argument]) => (value ?? argument ?? '').replace('!important', '').trim());
}

function isExemptShadow(value: string): boolean {
  return value === 'none' || value.startsWith('inset') || value.includes('highlight(');
}

function resolvedLevels(values: string[], locals: Map<string, string>): number[] {
  return values.map((value) => {
    const level = levelOf(value, locals);
    assert.ok(level !== undefined, `box-shadow ${value} resolves to an elevation level`);
    return level;
  });
}

function levelsOfFile(name: string): number[] {
  const source = read(name);
  return resolvedLevels(shadowValues(source).filter((value) => !isExemptShadow(value)), definitions(source));
}

function compiledShadow(expression: string): string {
  const css = sass.compileString(`@use 'tokens' as *; .probe { box-shadow: ${expression}; }`, { loadPaths: [STYLES] }).css;
  return /box-shadow: ([^;]+);/.exec(css)?.[1] ?? '';
}

function ambientBlur(shadow: string): number {
  const layer = shadow.split(/,\s(?![^(]*\))/).at(-1) ?? '';
  return Number(/^\S+ \S+ (\d+)px/.exec(layer)?.[1]);
}

function tierLevel(tier: string[], tokens: Map<string, string>): number {
  const levels = tier.map((name) => levelOf(tokens.get(name) ?? '', NO_ALIASES));
  const first = levels[0];
  assert.ok(first !== undefined && levels.every((level) => level === first), `tier ${tier.join(', ')} sits at one level`);
  return first;
}

test('every text size comes from the type scale', () => {
  const tokens = read('_tokens.scss');
  for (const [name, value] of TYPE_SCALE) {
    assert.ok(tokens.includes(`${name}: ${value};`), `${name} is defined as ${value}`);
  }
  for (const [name, value] of FONT_ALIASES) {
    assert.ok(tokens.includes(`${name}: ${value};`), `${name} is an alias of ${value}`);
  }
  assert.equal(/\b(?:12\.5px|9px)\b/.test(tokens), false, '_tokens.scss has no 12.5px or 9px');
  assert.ok(read('settings-button.scss').includes('$popover-status-size: $text-xs;'));
  assert.ok(read('settings-page.scss').includes('$heading-size: tokens.$text-5xl;'));
  assert.equal(read('favorites.scss').includes('$tile-symbol-scale'), false);
  for (const name of stylesheets()) {
    const source = read(name);
    const aliases = localAliases(source);
    for (const value of fontSizes(source)) {
      assert.ok(usesScale(value, aliases), `${name}: font-size ${value} comes from the type scale`);
    }
    for (const value of fontShorthands(source)) {
      assert.match(value, /#\{tokens\.\$text-[a-z0-9-]+\}/, `${name}: font ${value} interpolates a scale token`);
      assert.equal(/\d+(?:\.\d+)?px/.test(value), false, `${name}: font ${value} has no raw px size`);
    }
  }
});

test('the dialog, the toast and the live label take the scale steps', () => {
  const tokens = read('_tokens.scss');
  assert.ok(tokens.includes('$dialog-text-size: $text-base;'));
  assert.ok(tokens.includes('$toast-font-size: $text-base;'));
  assert.ok(tokens.includes('$live-label-font-size: $text-3xs;'));
  const dialog = compiled('dialog.scss');
  assert.match(dialog, /\[data-vivarcdi-dialog\] p \{[^}]*font-size: 13px;/);
  assert.match(dialog, /\[data-vivarcdi-dialog\] label \{[^}]*font-size: 13px;/);
  assert.match(dialog, /\[data-vivarcdi-dialog\] \[role=alert\] \{[^}]*font-size: 13px;/);
  const toast = compiled('toast.scss');
  assert.match(toast, /\[data-vivarcdi-toast\] \{[^}]*font-size: 13px;/);
  const live = compiled('live-folders.scss');
  assert.match(live, /\[data-vivarcdi-live-label\] \{[^}]*font-size: 10px;/);
  for (const css of [dialog, toast, live]) {
    assert.equal(/(?<![\d.])12\.5px\b|(?<![\d.])9px\b/.test(css), false);
  }
});

test('every shadow comes from the elevation scale', () => {
  for (const [level, value] of ELEVATIONS) {
    assert.equal(compiledShadow(`$elevation-${level}`), value, `$elevation-${level} compiles to ${value}`);
  }
  for (const [name] of SHADOW_LEVELS) {
    const definition = TOKEN_DEFINITIONS.get(name);
    assert.ok(definition !== undefined, `${name} is defined`);
    assert.ok(levelOf(definition, NO_ALIASES) !== undefined, `${name} resolves to an elevation level`);
  }
  assert.equal(read('site-controls.scss').includes('--vivarcdi-panel-shadow'), false);
  for (const name of stylesheets()) {
    const source = read(name);
    const locals = definitions(source);
    assert.equal(source.includes('$arc-shadow-edge'), false, `${name} does not read the edge layer directly`);
    for (const value of shadowValues(source).filter((item) => !isExemptShadow(item))) {
      assert.ok(levelOf(value, locals) !== undefined, `${name}: box-shadow ${value} comes from the elevation scale`);
    }
  }
});

test('the elevation scale keeps the depth order of the surfaces', () => {
  const levels = ELEVATIONS.map(([level]) => compiledShadow(`$elevation-${level}`));
  assert.deepEqual(levels, ELEVATIONS.map(([, value]) => value));
  const blurs = levels.map(ambientBlur);
  assert.deepEqual(blurs, AMBIENT_BLURS);
  for (let index = 1; index < blurs.length; index += 1) {
    assert.ok((blurs[index] ?? 0) > (blurs[index - 1] ?? 0), 'the ambient blur grows with the level');
  }
  for (const [name, level] of SHADOW_LEVELS) {
    assert.equal(levelOf(TOKEN_DEFINITIONS.get(name) ?? '', NO_ALIASES), level, `${name} sits at level ${level}`);
  }
  assert.deepEqual(levelsOfFile('favorites.scss'), [2, 2]);
  assert.deepEqual(levelsOfFile('settings-button.scss'), [3]);
  assert.deepEqual(levelsOfFile('settings-page.scss'), [3]);
  assert.deepEqual(levelsOfFile('site-controls.scss'), [4, 4]);
  assert.deepEqual(levelsOfFile('space-theme.scss'), [4, 1]);
  const tiers = FR4_TIERS.map((tier) => tierLevel(tier, TOKEN_DEFINITIONS));
  assert.deepEqual(tiers, [1, 2, 3, 4, 4, 5, 6]);
});
