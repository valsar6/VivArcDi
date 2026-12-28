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
  assert.ok(read('settings-page.scss').includes('$heading-size: tokens.$text-2xl;'));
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
