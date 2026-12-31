import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const CONFIG = fileURLToPath(new URL('../../src/config.json', import.meta.url));
const ROOT = '#browser[data-vivarcdi-active]';
const PANEL = `${ROOT} [data-vivarcdi-site-controls]`;
const COLOR = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(|(?<![\w-])(?:white|black|red|green|blue|gray|grey)(?![\w-])/;
const VARIABLES = ['--colorBg', '--colorFg', '--colorHighlightBg'];

interface Rule {
  selector: string;
  body: string;
}

const source = (): string => readFileSync(`${STYLES}site-controls.scss`, 'utf8');
const compiled = (): string => sass.compile(`${STYLES}site-controls.scss`).css;
const rules = (): Rule[] =>
  [...compiled().matchAll(/^([^\s@}][^{]*)\{([^}]*)\}/gm)].map(([, selector, body]) => ({
    selector: (selector ?? '').trim(),
    body: body ?? '',
  }));
const bodyOf = (ending: string): string =>
  rules()
    .filter(({ selector }) => selector.split(/,\n/).some((part) => part.endsWith(ending)))
    .map(({ body }) => body)
    .join('\n');

test('site controls stylesheet has no literal color', () => {
  assert.doesNotMatch(source().replace(/#\{[^}]*\}/g, ''), COLOR);
  const css = compiled();
  for (const name of VARIABLES) {
    assert.match(css, new RegExp(`--vivarcdi-panel-[\\w-]+: var\\(${name},`), `${name} is read with a fallback`);
  }
  rules().forEach(({ selector, body }) => {
    const own = body
      .replace(/--vivarcdi-panel-[\w-]+:[^;]+;/g, '')
      .replace(/box-shadow:\s*[^;]+;/g, '')
      .replace(/var\(--[\w-]+,\s*[^()]*\)/g, 'var()');
    assert.doesNotMatch(own, COLOR, selector);
  });
});

test('site controls rules all start from the root', () => {
  const list = rules();
  assert.ok(list.length > 0);
  list.forEach(({ selector }) => selector.split(/,\n/).forEach((part) => assert.ok(part.startsWith(ROOT), part)));
});

test('site controls give the focused button an outline', () => {
  const focus = rules().find(({ selector }) => selector === `${PANEL} button:focus-visible`);
  assert.ok(focus, 'the focused button has a rule');
  assert.match(focus.body, /outline: [^;]*solid var\(--vivarcdi-panel-accent\)/);
  assert.match(focus.body, /outline-offset: -2px/);
});

test('site controls panel shows no outline when it takes the focus itself', () => {
  assert.match(bodyOf(`${PANEL}:focus`), /outline: none/);
});

test('site controls panel is placed from the popup variables and scrolls', () => {
  const panel = rules().find(({ selector }) => selector === PANEL);
  assert.ok(panel, 'the panel has a rule');
  for (const declaration of [
    /position: fixed/,
    /top: var\(--vivarcdi-popup-top\)/,
    /left: var\(--vivarcdi-popup-left\)/,
    /max-height: var\(--vivarcdi-popup-max-height\)/,
    /width: 300px/,
    /border-radius: 32px/,
    /overflow-y: auto/,
  ]) {
    assert.match(panel.body, declaration);
  }
});

test('site controls lay out four page actions and six tiles per row', () => {
  assert.match(bodyOf(`${PANEL} [data-vivarcdi-page-actions]`), /grid-template-columns: repeat\(4, /);
  assert.match(bodyOf(`${PANEL} [data-vivarcdi-extension-grid]`), /grid-template-columns: repeat\(6, /);
});

test('site controls tiles show the pinned, turned off and selected states', () => {
  assert.match(bodyOf('[data-vivarcdi-pinned]::after'), /background: var\(--vivarcdi-panel-accent\)/);
  assert.match(bodyOf('[data-vivarcdi-off] :is(img, svg)'), /grayscale/);
  assert.match(bodyOf('[data-vivarcdi-extension-tile][aria-expanded=true]'), /background: var\(--vivarcdi-panel-hover\)/);
});

test('site controls panel draws still water under its footer', () => {
  const footer = `${PANEL} section[data-vivarcdi-section=footer]`;
  const water = bodyOf(`${footer}::after`);
  [/mask: url\(/, /pointer-events: none/, /background: var\(--colorHighlightBg/].forEach((declaration) =>
    assert.match(water, declaration),
  );
  assert.doesNotMatch(water, /animation|transition/);
});

test('site controls draw switches, segments, the fold and the tile menu', () => {
  assert.match(bodyOf('[aria-checked=true] > [data-vivarcdi-track]'), /background: var\(--vivarcdi-panel-accent\)/);
  assert.match(bodyOf('[data-vivarcdi-level][aria-pressed=true]'), /background: var\(--vivarcdi-panel-fg\)/);
  assert.match(bodyOf('[data-vivarcdi-extension-grid=off]'), /max-height: 174px/);
  assert.match(bodyOf('[data-vivarcdi-panel-menu=extension]'), /position: absolute/);
  assert.match(bodyOf('[data-vivarcdi-off]::before'), /rotate\(45deg\)/);
  assert.match(bodyOf(`${PANEL} [hidden]`), /display: none/);
});

test('site controls panel is flat, without outlines', () => {
  rules().forEach(({ selector, body }) => assert.doesNotMatch(body, /border(?:-top)?: (?!0)/, selector));
});

test('site controls panel does not move for a user who asks for less motion', () => {
  assert.match(compiled(), /prefers-reduced-motion: reduce\) \{[^}]*transition: none/);
});

test('site data dialog covers the panel and draws still water at its bottom', () => {
  const dialog = `${PANEL} [data-vivarcdi-site-data-dialog]`;
  const overlay = bodyOf(dialog);
  [
    /position: absolute/,
    /inset: 0/,
    /z-index: 3/,
    /padding: 14px 14px 24px/,
    /border-radius: 32px/,
    /background: var\(--vivarcdi-panel-bg\)/,
    /overflow-y: auto/,
    /flex-direction: column/,
  ].forEach((declaration) => assert.match(overlay, declaration));
  const water = bodyOf(`${dialog}::after`);
  [/mask: url\(/, /pointer-events: none/, /background: var\(--colorHighlightBg/, /height: 24px/].forEach((declaration) =>
    assert.match(water, declaration),
  );
  assert.doesNotMatch(water, /animation|transition/);
});

test('site data dialog sizes its back button, rows, count and actions', () => {
  assert.match(bodyOf(`${PANEL} button[data-vivarcdi-site-data-back]`), /width: 28px/);
  assert.match(bodyOf(`${PANEL} button[data-vivarcdi-site-data-back]`), /height: 28px/);
  assert.match(bodyOf(`${PANEL} [data-vivarcdi-site-data-host]`), /font-size: 14px/);
  assert.match(bodyOf(`${PANEL} [data-vivarcdi-site-data-stats]`), /border-radius: 12px/);
  assert.match(bodyOf(`${PANEL} [data-vivarcdi-site-data-stats]`), /background: var\(--vivarcdi-panel-fill\)/);
  assert.match(bodyOf(`${PANEL} [data-vivarcdi-site-data-row]`), /min-height: 34px/);
  assert.match(bodyOf(`${PANEL} [data-vivarcdi-site-data-count]`), /font-variant-numeric: tabular-nums/);
  assert.match(bodyOf(`${PANEL} button[data-vivarcdi-site-data-clear]`), /min-height: 34px/);
  assert.match(bodyOf(`${PANEL} button[data-vivarcdi-site-data-clear]`), /border-radius: 999px/);
  assert.match(bodyOf(`${PANEL} button[data-vivarcdi-site-data-all]`), /min-height: 32px/);
  assert.match(bodyOf(`${PANEL} [data-vivarcdi-site-data-actions]`), /margin-top: auto/);
});

test('site data dialog shows the cleared and failed status in their colors', () => {
  const status = `${PANEL} [data-vivarcdi-site-data-status]`;
  assert.match(bodyOf(`${status}[data-vivarcdi-site-data-status=cleared]`), /color: var\(--vivarcdi-panel-faded\)/);
  assert.match(bodyOf(`${status}[data-vivarcdi-site-data-status=failed]`), /color: var\(--vivarcdi-panel-alert-text\)/);
});

test('site controls stylesheet is part of the payload', () => {
  const config = JSON.parse(readFileSync(CONFIG, 'utf8')) as { styles: string[] };
  assert.ok(config.styles.includes('styles/site-controls.css'));
});
