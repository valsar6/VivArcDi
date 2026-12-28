import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';
import { Palettes } from '../../src/shared/look/Palettes.js';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const read = (name: string): string => readFileSync(`${STYLES}${name}`, 'utf8');
const shortHex = (color: string): string => color.replace(/^#(\w)\1(\w)\2(\w)\3$/, '#$1$2$3');
const compiled = (): string => sass.compile(`${STYLES}sidebar-look.scss`).css;
const ruleBody = (css: string, selector: RegExp): string => selector.exec(css)?.[1] ?? '';

const TOKENS: Array<[string, string]> = [
  ['$row-height', '36px'],
  ['$row-gap', '2px'],
  ['$row-radius', '8px'],
  ['$veil', '22%'],
  ['$hover-veil', '35%'],
  ['$scrollbar-width', '6px'],
  ['$pill-shadow', '0 1px 2px rgb(0 0 0 / 12%)'],
  ['$sidebar-muted-ink', '75%'],
];

test('sidebar look uses tokens', () => {
  const tokens = read('_tokens.scss');
  const source = read('sidebar-look.scss');
  const css = compiled();
  for (const [name, value] of TOKENS) {
    assert.ok(tokens.includes(`${name}: ${value};`), `${name} is defined as ${value}`);
    assert.ok(source.includes(name), `${name} is used`);
    assert.equal(source.includes(value), false, `${value} is not repeated in the stylesheet`);
  }
  assert.match(css, /height: 36px/);
  assert.match(css, /margin-bottom: 2px/);
  assert.match(css, /border-radius: 8px/);
  assert.match(css, /white 22%/);
  assert.match(css, /white 35%/);
  assert.match(css, /width: 6px/);
});

test('sidebar look rules all sit under the look mark', () => {
  const selectors = [...compiled().matchAll(/^([^\s@}][^{]*)\{/gm)].flatMap(([, list]) => (list ?? '').split(/,\n/));
  assert.ok(selectors.length > 0);
  for (const selector of selectors) {
    assert.ok(selector.trim().startsWith('#browser[data-vivarcdi-look]'), selector);
  }
});

test('the stylesheet falls back to the arclight palette', () => {
  const arclight = Palettes.byName('arclight');
  const css = compiled();
  assert.ok(css.includes(`--vivarcdi-space: var(--vivarcdi-space-theme, ${arclight.space})`));
  assert.ok(css.includes(`--vivarcdi-pill: var(--vivarcdi-pill-theme, ${shortHex(arclight.pill)})`));
  assert.ok(css.includes(`--vivarcdi-ink: var(--vivarcdi-ink-theme, ${arclight.ink})`));
});

test('a gradient paints the browser and clears the tab bar background', () => {
  const css = compiled();
  assert.match(css, /#browser\[data-vivarcdi-look\]\[data-vivarcdi-gradient\] \{\s*background: var\(--vivarcdi-grain, none\), var\(--vivarcdi-gradient\) !important;\s*background-size: 128px 128px, auto !important;/);
  assert.match(css, /\[data-vivarcdi-gradient\] #tabs-tabbar-container:is\(\.left, \.right\)[^{]*\{\s*background-color: transparent !important;/);
});

test('the gradient shows behind the panel bar', () => {
  assert.match(compiled(), /\[data-vivarcdi-gradient\] #switch\s*\{\s*background-color: transparent !important;/);
});

test('hides the flexible spacer of the tab bar', () => {
  assert.match(compiled(), /\.button-toolbar\.toolbar-spacer-flexible\)(:not\(body\[data-vivarcdi-wave\] \*\))?\s*\{\s*display: none !important;/);
});

test('tile icons are 20 px', () => {
  const css = sass.compile(`${STYLES}favorites.scss`).css;
  assert.match(css, /\[data-vivarcdi-tile\] > img \{\s*width: 20px;\s*height: 20px;/);
});

test('hides the tab bar buttons that only hold spacers', () => {
  assert.match(compiled(), /\.tabbar-nested-buttons:not\(:has\(\.button-toolbar:not\(\.toolbar-spacer, \.toolbar-spacer-flexible\)\)\)(:not\(body\[data-vivarcdi-wave\] \*\))?\s*\{\s*display: none !important;/);
});

test('the space name and the rows below keep the row spacing', () => {
  const css = compiled();
  assert.match(css, /\[data-vivarcdi-space-header\] \{[^}]*margin-block: 0 2px;/);
  assert.match(css, /\[data-vivarcdi-folders\] \{[^}]*padding-block: 0;/);
});

test('the bars revealed by Automatically hide UI keep the space color over the page', () => {
  const css = compiled();
  assert.match(css, /#browser\[data-vivarcdi-look\]\.auto-hide \.auto-hide-wrapper\s*\{\s*--vivarcdi-gradient: none;\s*--vivarcdi-grain: none;\s*background-color: var\(--vivarcdi-space\) !important;/);
});

test('draws the open tab close as an Arc X', () => {
  const tokens = read('_tokens.scss');
  const css = compiled();
  assert.match(tokens, /\$close-glyph: url\("data:image\/svg\+xml[^"]*viewBox='0 0 12 12'/);
  assert.match(tokens, /\$close-glyph-size: 12px;/);
  const base = ruleBody(css, /\.tab-wrapper \.close \{([^}]*)\}/);
  assert.match(base, /position: relative !important/);
  assert.match(base, /order: 0;/);
  assert.match(base, /flex: none/);
  assert.match(base, /width: 0;/);
  assert.match(base, /height: 24px;/);
  assert.match(base, /overflow: hidden/);
  assert.match(base, /opacity: 0;/);
  assert.match(base, /pointer-events: none/);
  const glyph = ruleBody(css, /\.tab-wrapper \.close::before \{([^}]*)\}/);
  assert.match(glyph, /width: 12px;/);
  assert.match(glyph, /height: 12px;/);
  assert.match(glyph, /mask: url\("data:image\/svg\+xml/);
  const hover = ruleBody(css, /\.tab-wrapper:hover \.close \{([^}]*)\}/);
  assert.match(hover, /width: 24px;/);
  assert.match(hover, /margin-inline-end: 6px;/);
  assert.match(hover, /opacity: 1;/);
  assert.match(hover, /pointer-events: auto/);
});

test('shows the Arc close badge only on button hover', () => {
  const css = compiled();
  const base = ruleBody(css, /\.tab-wrapper \.close \{([^}]*)\}/);
  assert.equal(/background-color:/.test(base), false);
  assert.match(base, /border-radius: 5px;/);
  const rowHover = ruleBody(css, /\.tab-wrapper:hover \.close \{([^}]*)\}/);
  assert.equal(/background-color:/.test(rowHover), false);
  const badge = ruleBody(css, /\.tab-wrapper \.close:hover \{([^}]*)\}/);
  assert.match(badge, /background-color: color-mix\(/);
  const glyph = ruleBody(css, /\.tab-wrapper \.close:hover::before \{([^}]*)\}/);
  assert.match(glyph, /background-color: color-mix\(/);
});

test('gives the title the hidden close space at rest', () => {
  const css = compiled();
  assert.match(css, /\.tab-wrapper:hover \.favicon \{[^}]*display: block !important/);
  const base = ruleBody(css, /\.tab-wrapper \.title \{([^}]*)\}/);
  assert.match(base, /display: block !important;/);
  assert.match(base, /min-width: 0;/);
  assert.match(base, /overflow: hidden;/);
  assert.match(base, /text-overflow: ellipsis;/);
  assert.match(base, /white-space: nowrap;/);
  assert.match(base, /padding-inline-end: 0;/);
  assert.equal(/\.tab-wrapper:hover \.title \{/.test(css), false);
  const pinned = ruleBody(css, /\.tab-position\.is-pinned:hover \.title \{([^}]*)\}/);
  assert.match(pinned, /padding-inline-end: 30px;/);
});

test('centers the Today title in its row', () => {
  const css = compiled();
  const wrapper = ruleBody(css, /\.tab-strip > :not\(\[data-vivarcdi-favorite\]\) \.tab-wrapper \{([^}]*)\}/);
  assert.match(wrapper, /align-items: center;/);
  const header = ruleBody(css, /\.tab-wrapper \.tab-header \{([^}]*)\}/);
  assert.match(header, /display: flex;/);
  assert.match(header, /align-items: center;/);
  assert.match(header, /height: 100%;/);
  const title = ruleBody(css, /\.tab-wrapper \.title \{([^}]*)\}/);
  assert.match(title, /align-self: center;/);
});

const ROW = String.raw`#tabs-container \.tab-strip > :not\(\[data-vivarcdi-favorite\]\) \.tab-wrapper`;
const rowRule = (css: string, state: string): string => ruleBody(css, new RegExp(`${ROW}${state} \\{([^}]*)\\}`));

test('a row that is neither hovered nor active has no background', () => {
  const css = compiled();
  const rest = rowRule(css, '');
  assert.match(rest, /background-color: transparent !important;/);
  assert.match(rest, /box-shadow: none;/);
  const tab = ruleBody(css, /#tabs-container \.tab-strip > :not\(\[data-vivarcdi-favorite\]\) \.tab \{([^}]*)\}/);
  assert.match(tab, /background: transparent !important;/);
});

test('a hovered row shows the veil and the close button', () => {
  const css = compiled();
  assert.match(rowRule(css, ':hover'), /background-color: var\(--vivarcdi-hover\) !important;/);
  assert.match(css, /--vivarcdi-hover: color-mix\(in srgb, white 35%, var\(--vivarcdi-space\)\);/);
  const rest = rowRule(css, ' \\.close');
  assert.match(rest, /opacity: 0;/);
  assert.match(rest, /pointer-events: none/);
  const hover = rowRule(css, ':hover \\.close');
  assert.match(hover, /width: 24px;/);
  assert.match(hover, /opacity: 1;/);
  assert.match(hover, /pointer-events: auto/);
});

test('the active row shows the light pill with a shadow', () => {
  const css = compiled();
  const active = rowRule(css, ':has\\(\\.tab\\.active\\)');
  assert.match(active, /background-color: var\(--vivarcdi-pill\) !important;/);
  assert.match(active, /box-shadow: 0 1px 2px rgba\(0, 0, 0, 0\.12\);/);
  assert.match(css, /--vivarcdi-pill: var\(--vivarcdi-pill-theme, #fff\);/);
});

test('an active Favorites tile uses the light pill and no accent color', () => {
  const css = compiled();
  const wrapper = ruleBody(css, /\.tab-strip > \[data-vivarcdi-favorite\] \.tab-wrapper:has\(\.tab\.active\),\n[^{]*\{([^}]*)\}/);
  assert.match(wrapper, /background-color: var\(--vivarcdi-pill\) !important;/);
  const own = ruleBody(css, /\[data-vivarcdi-tile\]\[data-vivarcdi-current\] \{([^}]*)\}/);
  assert.match(own, /background-color: var\(--vivarcdi-pill\) !important;/);
  const colors = ruleBody(css, /\[data-vivarcdi-tiles\] \{([^}]*)\}/);
  assert.match(colors, /--vivarcdi-tile-bg-active: var\(--vivarcdi-pill\);/);
  for (const body of [wrapper, own, colors]) {
    assert.equal(/colorHighlightBg|colorAccent|accent/i.test(body), false, body);
  }
});

const READABLE = 4.5;

function channelsOf(color: string): [number, number, number] {
  return [1, 3, 5].map((offset) => parseInt(color.slice(offset, offset + 2), 16)) as [number, number, number];
}

function over(ink: string, background: string, share: number): string {
  const back = channelsOf(background);
  const front = channelsOf(ink);
  const mixed = back.map((channel, index) => Math.round(channel * (1 - share) + (front[index] ?? 0) * share));
  return `#${mixed.map((value) => value.toString(16).padStart(2, '0')).join('')}`;
}

test('secondary text is readable on every palette', () => {
  const share = /^\$sidebar-muted-ink: (\d+(?:\.\d+)?)%;$/m.exec(read('_tokens.scss'))?.[1];
  assert.ok(share !== undefined, 'the token of the sidebar muted ink is a percent');
  assert.ok(read('sidebar-look.scss').includes('color-mix(in srgb, var(--vivarcdi-ink) #{$sidebar-muted-ink}, transparent)'));
  const subtitle = ruleBody(compiled(), /\[data-vivarcdi-folders\] \.vivarcdi-folders-subtitle \{([^}]*)\}/);
  assert.match(subtitle, /color: var\(--vivarcdi-muted\);/);
  assert.match(subtitle, /opacity: 1;/);
  for (const { name, space, ink, gradient } of Palettes.all) {
    for (const background of [space, ...(gradient?.stops ?? [])]) {
      const ratio = Palettes.contrast(over(ink, background, Number(share) / 100), background);
      assert.ok(ratio >= READABLE, `${name}: secondary text on ${background} is ${ratio.toFixed(2)}:1`);
    }
  }
});

test('the active folder row shows the pill with the shadow of an active Today row', () => {
  const css = compiled();
  const active = ruleBody(css, /\[data-vivarcdi-folders\] > \[data-vivarcdi-link-active\] \{([^}]*)\}/);
  assert.match(active, /background-color: var\(--vivarcdi-pill\) !important;/);
  const today = /box-shadow: ([^;]+);/.exec(rowRule(css, ':has\\(\\.tab\\.active\\)'))?.[1];
  assert.ok(today !== undefined, 'the active Today row has a shadow');
  assert.match(active, new RegExp(`box-shadow: ${today.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
});

test('the veil and the hover follow the space color and the text follows the palette', () => {
  const css = compiled();
  assert.match(css, /--vivarcdi-space: var\(--vivarcdi-space-theme, #d0c9c5\);/);
  assert.match(css, /--vivarcdi-veil: color-mix\(in srgb, white 22%, var\(--vivarcdi-space\)\);/);
  assert.match(css, /--vivarcdi-hover: color-mix\(in srgb, white 35%, var\(--vivarcdi-space\)\);/);
  assert.match(css, /--vivarcdi-ink: var\(--vivarcdi-ink-theme, #212121\);/);
  const title = rowRule(css, ' \\.title');
  assert.match(title, /color: var\(--vivarcdi-ink\) !important;/);
});
