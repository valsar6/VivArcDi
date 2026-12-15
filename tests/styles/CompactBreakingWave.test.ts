import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const SOURCES = fileURLToPath(new URL('../../src/', import.meta.url));
const STYLESHEET = 'compact-breaking-wave.scss';
const read = (path: string): string => readFileSync(path, 'utf8');
const style = (name: string): string => read(`${STYLES}${name}`);
const compiled = (): string => sass.compile(`${STYLES}${STYLESHEET}`).css;
const GUARD = 'body[data-vivarcdi-wave="breaking-wave"]';
const selectors = (): string[] =>
  [...compiled().matchAll(/([^{}]+)\{/g)]
    .flatMap(([, list]) => (list ?? '').split(/,\n/))
    .map((selector) => selector.trim().replace(/=([\w-]+)\]/g, '="$1"]'))
    .filter((selector) => !selector.startsWith('@'));

function tokenValue(name: string): string {
  const pattern = new RegExp(`^\\${name}:\\s*(.+);$`, 'm');
  const found = pattern.exec(style('_tokens.scss')) ?? pattern.exec(style('_vivaldi.scss'));
  assert.ok(found, `${name} is defined in a token file`);
  return (found[1] ?? '')
    .replace(/^'(.*)'$/, '$1')
    .replace(/#\{(\$[\w-]+)\}/g, (_match, inner: string) => tokenValue(inner));
}

const TOKENS: Array<[string, string]> = [
  ['$breaking-wave', GUARD],
  ['$workspace-label', '.button-title'],
  ['$workspace-button', '.tabbar-workspace-button'],
  ['$new-tab-button', '.button-toolbar.newtab'],
  ['$compact-bar-button-size', '28px'],
  ['$compact-wrap-width', '116px'],
  ['$compact-bar-button-min', '24px'],
];

const SIZED = ['$compact-bar-gap'];

test('compact rules apply only under the breaking wave attribute', () => {
  const list = selectors();
  assert.ok(list.length > 0);
  for (const selector of list) {
    assert.ok(selector.startsWith(GUARD), selector);
  }
});

test('without the breaking wave attribute the bottom bar is unchanged', () => {
  for (const selector of selectors()) {
    assert.ok(selector.startsWith(GUARD), `${selector} is outside the breaking wave attribute`);
  }
  assert.equal(sass.compile(`${STYLES}_tokens.scss`).css.trim(), '', 'the tokens print no rule');
  const others = readdirSync(STYLES).filter((name) => name.endsWith('.scss') && name !== STYLESHEET && name !== '_tokens.scss');
  assert.ok(others.length > 0);
  for (const name of others) {
    const source = style(name);
    assert.equal(source.includes('breaking-wave'), false, `${name} does not mention the breaking wave`);
    assert.equal(source.includes('compact-breaking-wave'), false, `${name} does not use the compact stylesheet`);
  }
});

test('compact workspace label is hidden with important specificity', () => {
  const rules = [...compiled().matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));
  const label = rules.find(({ selector, body }) =>
    selector.includes('.tabbar-workspace-button') &&
    selector.includes('.button-title') &&
    /display:\s*none\s*!important/.test(body),
  );
  assert.ok(label, 'the compact workspace label beats native Vivaldi styles');
});

test('compact breaking wave uses tokens', () => {
  const source = style(STYLESHEET);
  for (const [name, value] of TOKENS) {
    assert.equal(tokenValue(name), value, `${name} is defined as ${value}`);
    assert.ok(source.includes(name), `${name} is used`);
    assert.equal(source.includes(value), false, `${name} is not repeated as ${value}`);
  }
  for (const name of SIZED) {
    assert.match(tokenValue(name), /^\d+px$/, `${name} is a pixel size`);
    assert.ok(source.includes(name), `${name} is used`);
  }
  assert.equal(source.includes('px'), false, 'no size is inlined in the stylesheet');
  assert.equal(source.includes('data-vivarcdi'), false, 'no attribute selector is inlined in the stylesheet');
});

test('compact breaking wave needs the archive, workspace and new-tab buttons', () => {
  const list = selectors();
  assert.ok(list.length > 0);
  for (const selector of list) {
    assert.ok(selector.startsWith(`${GUARD}${tokenValue('$wave-compact')}`), `${selector} needs the compact mark`);
  }
});

test('compact breaking wave never writes preferences', () => {
  const helpers = [`${STYLES}${STYLESHEET}`, `${SOURCES}modules/today/ArchiveButton.ts`];
  for (const path of helpers) {
    const source = read(path);
    assert.equal(/prefs/i.test(source), false, `${path} does not touch preferences`);
    assert.equal(/\bset\s*\(\s*\{\s*path/.test(source), false, `${path} writes no path`);
  }
});
