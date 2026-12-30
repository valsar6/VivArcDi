import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const ROOT = '#browser[data-vivarcdi-active]';
const NATIVE_ICON = '.SiteInfoButton';
const NARROW = '#tabs-tabbar-container.narrow';
const NARROW_VERTICAL = '#tabs-tabbar-container.narrow:is(.left, .right)';
const EXTENSION_POPUP = '[data-vivarcdi-popup=extension]';
const COPY_LINK = '[data-vivarcdi-address-action=copyLink]';
const EXTENSION_SHORTCUT = '[data-vivarcdi-address-action=extensionShortcut]';
const TRANSLATE = '[data-vivarcdi-address-action=translate]';
const SITE_CONTROLS = '[data-vivarcdi-address-action=siteControls]';
const ADDRESS_PANEL = '[data-vivarcdi-popup=address]';
const ADDRESS_GROUP = '[data-vivarcdi-address-actions]';
const PANEL_INFO = '[data-vivarcdi-address-edit-info]';
const PAGE_BUTTONS = '[data-vivarcdi-page-buttons]';
const source = (): string => readFileSync(`${STYLES}address-actions.scss`, 'utf8');
const compiled = (): string => sass.compile(`${STYLES}address-actions.scss`).css;
const columnScroll = (): string => sass.compile(`${STYLES}column-scroll.scss`).css;
const rulesOf = (css: string): Array<{ selector: string; body: string }> =>
  [...css.matchAll(/^([^\s@}][^{]*)\{([^}]*)\}/gm)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));
const rules = (): Array<{ selector: string; body: string }> => rulesOf(compiled());

test('address actions stylesheet has no literal color', () => {
  const colors = [/#[0-9a-fA-F]{3,8}\b/, /\brgba?\(/, /\bhsla?\(/, /\b(?:white|black|red|green|blue|gray|grey)\b/];
  const text = source().replace(/#\{[^}]*\}/g, '');
  colors.forEach((color) => assert.equal(color.test(text), false, `${color} found in address-actions.scss`));
});

test('address actions rules all start from the root', () => {
  const list = rules();
  assert.ok(list.length > 0);
  list.forEach(({ selector }) => assert.ok(selector.startsWith(ROOT), selector));
});

test('address actions collapse the native icon and keep its popup visible', () => {
  const collapse = rules().find(({ selector }) => selector.endsWith(NATIVE_ICON));
  assert.ok(collapse, 'the native icon has a rule');
  assert.match(collapse.body, /width: 0/);
  assert.match(collapse.body, /visibility: hidden/);
  assert.equal(/overflow: hidden/.test(collapse.body), false);
  assert.equal(/opacity/.test(collapse.body), false);
  const popup = rules().find(({ selector }) => selector.endsWith(`${NATIVE_ICON} .button-popup`));
  assert.ok(popup, 'the popup has a rule');
  assert.match(popup.body, /visibility: visible/);
  rules()
    .filter(
      ({ selector }) =>
        !selector.endsWith(COPY_LINK) &&
        !selector.endsWith(EXTENSION_SHORTCUT) &&
        !selector.includes(EXTENSION_POPUP) &&
        !selector.includes(NARROW) &&
        !selector.includes(ADDRESS_PANEL),
    )
    .forEach(({ selector, body }) => assert.equal(/display: none/.test(body), false, selector));
});

test('address actions give the focused button an outline', () => {
  const focus = rules().find(({ selector }) => selector.endsWith('button:focus-visible'));
  assert.ok(focus, 'the focused button has a rule');
  assert.match(focus.body, /outline: [^;]*solid/);
});

test('no popup rule changes the overflow of the sidebar ancestors', () => {
  const ancestors = /#tabs-container|div\.inner|\.inner|#main/;
  rules()
    .filter(({ selector }) => ancestors.test(selector))
    .forEach(({ selector, body }) => assert.equal(/overflow/.test(body), false, selector));
  rulesOf(columnScroll())
    .filter(({ selector }) => selector.includes('.button-popup'))
    .forEach(({ selector }) => assert.fail(selector));
  const scroll = rulesOf(columnScroll()).find(({ selector }) => selector.endsWith('#tabs-container[data-vivarcdi-column-scroll]'));
  assert.ok(scroll, 'the column scroll rule exists');
  assert.match(scroll.body, /overflow: hidden auto/);
  assert.equal(readFileSync(`${STYLES}_tokens.scss`, 'utf8').includes('popup-clippers'), false);
});

test('floating popup rule fixes the popup and clears its margin', () => {
  const rule = rules().find(
    ({ selector }) => selector.includes('data-vivarcdi-floating') && selector.includes('.UrlBar-AddressField .button-popup'),
  );
  assert.ok(rule);
  assert.ok(rule.selector.startsWith(ROOT), rule.selector);
  assert.match(rule.body, /position: fixed/);
  assert.match(rule.body, /margin: 0/);
  for (const side of ['top', 'left', 'width']) {
    assert.match(rule.body, new RegExp(`(?:^|\\s)${side}: var\\(--vivarcdi-popup-${side}\\)`));
  }
});

test('site popup window caps its height to the room below the button', () => {
  const [rule] = rules().filter(({ selector }) => selector.includes('data-vivarcdi-floating'));
  assert.ok(rule);
  assert.match(rule.body, /max-height: min\(var\(--popupMaxHeight, 65vh\), var\(--vivarcdi-popup-max-height\)\)/);
});

test('narrow address field shows only the site controls button inside the field', () => {
  const narrow = rules().filter(({ selector }) => selector.includes(NARROW));
  const copy = narrow.find(({ selector }) => selector.endsWith(COPY_LINK));
  assert.ok(copy, 'the copy-link button has a narrow rule');
  assert.match(copy.body, /display: none/);
  const extension = narrow.find(({ selector }) => selector.endsWith(EXTENSION_SHORTCUT));
  assert.ok(extension, 'the extension-shortcut button has a narrow rule');
  assert.match(extension.body, /display: none/);
  const translate = narrow.find(
    ({ selector }) => selector.endsWith(TRANSLATE) && !selector.includes(ADDRESS_PANEL),
  );
  assert.ok(translate, 'the translate button has a narrow rule');
  assert.match(translate.body, /display: none/);
  assert.equal(narrow.some(({ selector }) => selector.includes('siteControls')), false);
  const group = narrow.find(({ selector }) => selector.endsWith('[data-vivarcdi-address-actions]'));
  assert.ok(group, 'the button group has a narrow rule');
  assert.match(group.body, /position: absolute/);
  assert.match(group.body, /inset: 0/);
  assert.match(group.body, /justify-content: center/);
  const field = narrow.find(({ selector }) => selector.endsWith('.UrlBar-AddressField'));
  assert.ok(field, 'the field has a narrow rule');
  assert.match(field.body, /position: relative/);
});

test('address actions narrow rules start from the narrow tab bar', () => {
  const narrow = rules().filter(({ selector }) => selector.includes(NARROW));
  assert.ok(narrow.length > 0);
  narrow.forEach(({ selector }) => assert.ok(selector.startsWith(`${ROOT} ${NARROW}`), selector));
});

test('address actions narrow rules apply only to a vertical bar', () => {
  const narrow = rules().filter(({ selector }) => selector.includes(NARROW));
  narrow.forEach(({ selector }) => assert.ok(selector.startsWith(`${ROOT} ${NARROW_VERTICAL}`), selector));
  ['.UrlBar-AddressField', ADDRESS_GROUP, COPY_LINK, EXTENSION_SHORTCUT].forEach((target) =>
    assert.ok(narrow.some(({ selector }) => selector.endsWith(target)), `${target} has a narrow rule`));
  rules().forEach(({ selector }) => assert.equal(/\.(?:top|bottom)\b/.test(selector), false, selector));
  assert.equal(/@container/.test(compiled()), false);
  assert.equal(/@media[^{]*width/.test(compiled()), false);
});

test('popup window animates opacity and transform only and honors reduced motion', () => {
  const css = compiled();
  const window = rules().find(({ selector }) => selector === `${ROOT} [data-vivarcdi-popup]`);
  assert.ok(window, 'the popup window has a rule');
  assert.match(window.body, /transition: opacity 120ms ease-out, transform 120ms ease-out/);
  const states = rules().filter(({ selector }) => selector.includes('data-vivarcdi-popup-state'));
  assert.ok(states.length >= 2, 'the entering and leaving states have rules');
  states.forEach(({ selector }) => assert.ok(selector.startsWith(ROOT), selector));
  const entering = states.find(({ selector }) => selector.includes('entering'));
  assert.ok(entering, 'the entering state has a rule');
  assert.match(entering.body, /opacity: 0/);
  assert.match(entering.body, /transform: var\(--vivarcdi-popup-from\)/);
  const leaving = states.find(({ selector }) => selector.endsWith('[data-vivarcdi-popup-state=leaving]') && !selector.includes('entering'));
  assert.ok(leaving, 'the leaving state has a rule');
  assert.match(leaving.body, /transition-duration: 80ms/);
  states.forEach(({ selector, body }) => assert.equal(/\b(?:top|left|right|width|height|margin|translate):/.test(body), false, selector));
  assert.match(window.body, /--vivarcdi-popup-from: translateY\(-4px\)/);
  const variant = (attribute: string): string => rules().find(({ selector }) => !selector.includes(ADDRESS_PANEL) && selector.endsWith(`[${attribute}]`) || selector.endsWith(`[${attribute}=end]`))?.body ?? '';
  assert.match(variant('data-vivarcdi-popup-flip'), /translateY\(4px\)/);
  assert.match(variant('data-vivarcdi-popup-side'), /translateX\(4px\)/);
  assert.match(variant('data-vivarcdi-popup-tall'), /--vivarcdi-popup-from: none/);
  const reduced = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?\})\s*\}/);
  assert.ok(reduced, 'the reduced motion query exists');
  assert.match(reduced[1] ?? '', /transition: none/);
  const arrow = rules().find(({ selector }) => selector.includes('::before') && selector.includes('::after') && selector.includes(EXTENSION_POPUP));
  assert.ok(arrow, 'the extension popup arrow has a rule');
  assert.match(arrow.body, /display: none/);
  assert.equal(/transition:[^;]*\b(?!opacity|transform)(?:all|top|left|width|height)\b/.test(css), false);
});

test('address edit popup shows Copy link and Translate beside the info icon', () => {
  const group = rules().find(
    ({ selector }) => selector.includes(ADDRESS_PANEL) && selector.endsWith(ADDRESS_GROUP) && !selector.includes(NARROW),
  );
  assert.ok(group, 'the address kind has a rule for the pill buttons');
  assert.match(group.body, /visibility: visible/);
  assert.match(group.body, /position: absolute/);
  assert.match(group.body, /(?:^|\s)top: var\(--vivarcdi-address-row-top\)/);
  assert.match(group.body, /(?:^|\s)bottom: var\(--vivarcdi-address-row-bottom\)/);
  assert.match(group.body, /right: 44px/);
  assert.match(group.body, /z-index: 3/);
  assert.equal(/display: none/.test(group.body), false);
  const hidden = rules().find(({ selector }) => selector.includes(ADDRESS_PANEL) && selector.endsWith(SITE_CONTROLS));
  assert.ok(hidden, 'the panel has a rule for the site controls button');
  assert.match(hidden.body, /display: none/);
  assert.ok(hidden.selector.includes(EXTENSION_SHORTCUT), hidden.selector);
  const base = rules().find(({ selector }) => selector === `${ROOT} ${ADDRESS_GROUP}`);
  assert.ok(base, 'the pill buttons have a base rule');
  assert.equal(/visibility: hidden/.test(base.body), false);
  assert.equal(/display: none/.test(base.body), false);
  const restore = rules().find(
    ({ selector }) =>
      selector.includes(NARROW_VERTICAL) && selector.includes(ADDRESS_PANEL) && selector.endsWith(TRANSLATE),
  );
  assert.ok(restore, 'the narrow open panel restores Translate and Copy link');
  assert.match(restore.body, /display: inline-flex/);
  assert.ok(restore.selector.includes(COPY_LINK), restore.selector);
  const narrowGroup = rules().find(
    ({ selector }) =>
      selector.includes(NARROW_VERTICAL) && selector.includes(ADDRESS_PANEL) && selector.endsWith(ADDRESS_GROUP),
  );
  assert.ok(narrowGroup, 'the narrow open panel places the group beside the info icon');
  assert.match(narrowGroup.body, /(?:^|\s)top: var\(--vivarcdi-address-row-top\)/);
  assert.match(narrowGroup.body, /(?:^|\s)bottom: var\(--vivarcdi-address-row-bottom\)/);
  assert.match(narrowGroup.body, /right: 44px/);
  assert.match(narrowGroup.body, /inset: auto/);
  assert.match(narrowGroup.body, /margin: 0/);
  assert.match(narrowGroup.body, /justify-content: flex-start/);
});

test('address edit popup resets the native focus outline and keeps its border', () => {
  const panel = rules().find(({ selector }) => selector === `${ROOT} ${ADDRESS_PANEL}`);
  assert.ok(panel, 'the open address has a panel rule');
  assert.match(panel.body, /border: 1px solid var\(--colorBorder/);
  assert.match(panel.body, /box-shadow: .*0 8px 20px/);
  assert.match(panel.body, /outline: none/);
});

test('the site information button keeps its place with the group button look', () => {
  const info = rules().find(({ selector }) => selector.includes(ADDRESS_PANEL) && selector.endsWith(PANEL_INFO));
  assert.ok(info, 'the info icon has a rule in the address panel');
  assert.match(info.body, /position: absolute/);
  assert.match(info.body, /z-index: 3/);
  assert.match(info.body, /(?:^|\s)top: var\(--vivarcdi-address-row-top\)/);
  assert.match(info.body, /(?:^|\s)bottom: var\(--vivarcdi-address-row-bottom\)/);
  assert.match(info.body, /right: 20px/);
  assert.match(info.body, /display: inline-flex/);
  assert.match(info.body, /align-items: center/);
  assert.match(info.body, /justify-content: center/);
  assert.match(info.body, /width: 22px/);
  assert.match(info.body, /height: 22px/);
  assert.match(info.body, /margin: 0/);
  assert.match(info.body, /padding: 0/);
  assert.match(info.body, /border: 0/);
  assert.match(info.body, /border-radius: 6px/);
  assert.match(info.body, /background: transparent/);
  assert.match(info.body, /color: color-mix\(in srgb, var\(--colorFg, #212121\) 70%, transparent\)/);
  const hover = rules().find(({ selector }) => selector.includes(PANEL_INFO) && selector.endsWith(':hover'));
  assert.ok(hover, 'the info icon has a hover rule');
  assert.match(hover.body, /color-mix\(in srgb, var\(--colorFg, #212121\) 12%, transparent\)/);
  const focus = rules().find(({ selector }) => selector.includes(PANEL_INFO) && selector.endsWith(':focus-visible'));
  assert.ok(focus, 'the info icon has a focus rule');
  assert.match(focus.body, /outline: 2px solid var\(--colorHighlightBg, #3159ab\)/);
  const svg = rules().find(({ selector }) => selector.includes(PANEL_INFO) && selector.endsWith('svg'));
  assert.ok(svg, 'the info icon has an svg rule');
  assert.match(svg.body, /width: 16px/);
  assert.match(svg.body, /height: 16px/);
});

test('lit Translate uses the accent color and keeps its focus outline', () => {
  const lit = rules().find(
    ({ selector }) => selector.includes(TRANSLATE) && selector.includes('aria-pressed'),
  );
  assert.ok(lit, 'the lit Translate has a rule');
  assert.match(lit.selector, /aria-pressed=true/);
  assert.match(lit.body, /color: var\(--colorHighlightBg, #3159ab\)/);
  assert.match(lit.body, /background: color-mix\(in srgb, var\(--colorHighlightBg, #3159ab\) 12%, transparent\)/);
  assert.equal(/outline:/.test(lit.body), false);
  const focus = rules().find(({ selector }) => selector.endsWith('button:focus-visible'));
  assert.ok(focus, 'the focused button still has its outline');
  assert.match(focus.body, /outline: 2px solid var\(--colorHighlightBg, #3159ab\)/);
});

test('bookmark button leaves the tab-bar field and keeps its popup', () => {
  const tabBar = ':is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField';
  const hidden = rules().find(
    ({ selector }) => selector.includes(PAGE_BUTTONS) && selector.includes('BookmarkButton-Button > button'),
  );
  assert.ok(hidden, 'the bookmark button has a hiding rule');
  assert.ok(hidden.selector.includes('.BookmarkButton'), hidden.selector);
  assert.ok(hidden.selector.includes(tabBar), hidden.selector);
  rules()
    .filter(({ selector }) => selector.includes(PAGE_BUTTONS) && selector.includes('BookmarkButton-Button'))
    .forEach(({ selector }) => {
      assert.equal(/BookmarkButton-Button\s+button/.test(selector), false, selector);
      assert.ok(
        /BookmarkButton-Button\s*>\s*button/.test(selector) ||
          selector.endsWith('.BookmarkButton') ||
          selector.endsWith('.BookmarkButton-Button'),
        selector,
      );
    });
  assert.match(hidden.body, /border: 0/);
  assert.match(hidden.body, /box-sizing: border-box/);
  assert.match(hidden.body, /width: 0/);
  assert.match(hidden.body, /min-width: 0/);
  assert.match(hidden.body, /max-width: 0/);
  assert.match(hidden.body, /margin: 0/);
  assert.match(hidden.body, /padding: 0/);
  assert.match(hidden.body, /overflow: visible/);
  assert.match(hidden.body, /visibility: hidden/);
  assert.equal(/display: none/.test(hidden.body), false);
  const anchor = rules().find(
    ({ selector }) => selector.includes(PAGE_BUTTONS) && selector.endsWith('.BookmarkButton-Button'),
  );
  assert.ok(anchor, 'the hidden bookmark anchor keeps the width of the button it replaces');
  assert.match(anchor.body, /padding-left: 22px/);
  const popup = rules().find(
    ({ selector }) => selector.includes(PAGE_BUTTONS) && selector.includes('BookmarkButton') && selector.endsWith('.button-popup'),
  );
  assert.ok(popup, 'the bookmark popup has a visible rule');
  assert.ok(popup.selector.includes(tabBar), popup.selector);
  assert.match(popup.body, /visibility: visible/);
});

test('address edit popup animates opacity and transform only and honors reduced motion', () => {
  const css = compiled();
  const fade = rules().find(
    ({ selector, body }) => selector.includes(ADDRESS_PANEL) && /--vivarcdi-popup-from: none/.test(body),
  );
  assert.ok(fade, 'the address kind fades without a translate');
  const window = rules().find(({ selector }) => selector === `${ROOT} [data-vivarcdi-popup]`);
  assert.ok(window, 'the shared popup window has a rule');
  assert.match(window.body, /transition: opacity [^;]*transform/);
  assert.equal(/transition:[^;]*\b(?:all|top|left|width|height)\b/.test(window.body), false);
  const states = rules().filter(
    ({ selector }) => selector.includes('[data-vivarcdi-popup]') && selector.includes('data-vivarcdi-popup-state'),
  );
  assert.ok(states.length >= 2, 'the entering and leaving states have rules');
  const motion = states.filter(({ body }) => /opacity: 0/.test(body));
  assert.ok(motion.length >= 1, 'the shared state fades from opacity 0');
  motion.forEach(({ body }) => assert.match(body, /transform: var\(--vivarcdi-popup-from\)/));
  states.forEach(({ selector, body }) => {
    assert.equal(/\b(?:top|left|right|width|height|margin|translate):/.test(body), false, selector);
  });
  const reduced = css.match(/@media \(prefers-reduced-motion: reduce\) \{([\s\S]*?)\}\s*\}/);
  assert.ok(reduced, 'the reduced motion query exists');
  assert.match(reduced[1] ?? '', /\[data-vivarcdi-popup\][\s,]/);
  assert.match(reduced[1] ?? '', /transition: none/);
});

test('popup close button style rule matches where the button is inserted', () => {
  const rule = rules().find(({ selector }) => selector === `${ROOT} [data-vivarcdi-popup-close]`);
  assert.ok(rule, 'the close button has a rule under the root');
  assert.match(rule.body, /position: fixed/);
  const insertion = readFileSync(fileURLToPath(new URL('../../src/modules/addressactions/popups/PopupCloseButton.ts', import.meta.url)), 'utf8');
  assert.match(insertion, /parent\.append\(button\)/);
  assert.equal(/document\.body/.test(insertion), false);
  const catalog = JSON.parse(readFileSync(fileURLToPath(new URL('../../src/selectors/8.1.json', import.meta.url)), 'utf8')) as Record<string, string>;
  assert.ok(ROOT.startsWith(catalog['browser'] ?? '?'));
});

test('floating popup rule reaches a site popup on the browser root', () => {
  const [rule] = rules().filter(({ selector }) => selector.includes('data-vivarcdi-floating'));
  assert.ok(rule);
  const parts = rule.selector.split(/,\n/);
  assert.ok(parts.includes(`${ROOT} > .SiteInfo.button-popup[data-vivarcdi-floating]`), rule.selector);
  assert.equal(parts.length, 2, rule.selector);
  parts.forEach((part) => assert.ok(part.endsWith('[data-vivarcdi-floating]'), part));
});

test('root site popup rule overrides the inline position of Vivaldi', () => {
  const own = rules().find(({ selector }) => selector === `${ROOT} > .SiteInfo.button-popup[data-vivarcdi-floating]`);
  assert.ok(own, 'the site popup on the browser root has a rule of its own');
  assert.match(own.body, /(?:^|\s)top: var\(--vivarcdi-popup-top\) !important/);
  assert.match(own.body, /(?:^|\s)left: var\(--vivarcdi-popup-left\) !important/);
  assert.match(own.body, /(?:^|\s)right: auto !important/);
  assert.match(own.body, /(?:^|\s)inset-block-end: auto !important/);
  rules()
    .filter(({ selector }) => selector.includes('.UrlBar-AddressField .button-popup'))
    .forEach(({ selector, body }) => assert.equal(body.includes('!important'), false, selector));
});

test('floating popup rule does not depend on the anchor positioning of Vivaldi', () => {
  const floating = rules().filter(({ selector }) => selector.includes('data-vivarcdi-floating'));
  assert.equal(floating.length, 2);
  floating.forEach(({ selector, body }) => {
    assert.match(body, /(?:^|\s)position-anchor: none/, selector);
    assert.match(body, /(?:^|\s)position-area: none/, selector);
  });
  const own = floating.find(({ selector }) => selector === `${ROOT} > .SiteInfo.button-popup[data-vivarcdi-floating]`);
  assert.ok(own);
  assert.match(own.body, /(?:^|\s)position-anchor: none !important/);
  assert.match(own.body, /(?:^|\s)position-area: none !important/);
  assert.equal(/(?:width|height): (?!var)/.test(own.body), false);
});

test('floating popup rule drops the margin of Vivaldi', () => {
  const floating = rules().filter(({ selector }) => selector.includes('data-vivarcdi-floating'));
  floating.forEach(({ selector, body }) => assert.match(body, /(?:^|\s)margin: 0/, selector));
  const own = floating.find(({ selector }) => selector === `${ROOT} > .SiteInfo.button-popup[data-vivarcdi-floating]`);
  assert.ok(own);
  assert.match(own.body, /(?:^|\s)margin: 0 !important/);
});

test('address edit popup info icon paints above the native box', () => {
  const tokens = readFileSync(`${STYLES}_tokens.scss`, 'utf8');
  const token = /\$address-panel-info-z-index:\s*(\d+)/.exec(tokens);
  assert.ok(token, 'the info icon layer token exists');
  const value = Number(token[1]);
  assert.ok(value > 2, 'the icon paints above the native box, measured at z-index 2 on 8.3.4191.52');
  const rule = rules().find(({ selector }) => selector.includes(ADDRESS_PANEL) && selector.endsWith(PANEL_INFO));
  assert.ok(rule, 'the info icon has a rule in the address panel');
  assert.match(rule.body, new RegExp(`(?:^|\\s)z-index: ${value}(?:\\s|;)`), rule.body);
});

const panelRule = (tail: string): string => {
  const rule = rules().find(({ selector }) => selector === `${ROOT} ${ADDRESS_PANEL}${tail}`);
  assert.ok(rule, `the open address has a rule for "${tail}"`);
  return rule.body;
};

test('open address surface is a tall rounded row that grows with the list', () => {
  const panel = panelRule('');
  assert.match(panel, /border-radius: 32px/);
  assert.match(panel, /box-sizing: border-box/);
  assert.match(panel, /(?:^|\s)height: auto/);
  assert.match(panel, /min-height: 62px/);
  assert.match(panel, /max-height: none/);
  assert.match(panel, /align-items: flex-start/);
  assert.match(panel, /box-shadow: [^;]*!important/);
  assert.match(panel, /--vivarcdi-address-row-top: 19px/);
  assert.match(panel, /--vivarcdi-address-row-bottom: auto/);
  assert.match(panelRule(' > .toolbar-insideinput'), /height: 60px/);
  const input = panelRule(' .UrlBar-UrlField');
  assert.match(input, /height: 60px/);
  assert.match(input, /font-size: 16px/);
  assert.match(input, /padding: 0 104px 0 48px/);
});

test('open address holds the native list without its box and leaves the water free', () => {
  const list = panelRule(' .OmniDropdown');
  [/position: static/, /background: transparent/, /border: 0/, /box-shadow: none/, /border-radius: 0/, /padding: 0 10px 32px/]
    .forEach((declaration) => assert.match(list, declaration));
  assert.match(list, /max-height: calc\(var\(--vivarcdi-address-panel-room\) - 62px\)/);
  const collection = panelRule(' .OmniDropdown-Collection');
  assert.match(collection, /min-height: 0/);
  assert.match(collection, /max-height: none/);
  assert.match(collection, /overflow-y: auto/);
});

test('open address water is still, clipped and never takes the pointer', () => {
  const water = rules().find(({ selector }) => selector.includes(`${ADDRESS_PANEL}::before`) && selector.includes(`${ADDRESS_PANEL}::after`));
  assert.ok(water, 'the two layers share a rule');
  [/pointer-events: none/, /z-index: 0/, /(?:^|\s)height: 24px/, /(?:^|\s)bottom: 0/, /border-radius: 0 0 31px 31px/, /mask: url\(/]
    .forEach((declaration) => assert.match(water.body, declaration));
  assert.match(water.body, /background: var\(--colorHighlightBg/);
  assert.match(panelRule('::before'), /opacity: 0?\.12/);
  assert.match(panelRule('::after'), /opacity: 0?\.2/);
  assert.match(panelRule('::after'), /mask-position: -35px 9px/);
  rules()
    .filter(({ selector }) => selector.includes(ADDRESS_PANEL))
    .forEach(({ selector, body }) => assert.equal(/animation|transition/.test(body), false, selector));
});

test('open address growing upward keeps its row at the bottom under the list', () => {
  const flip = '[data-vivarcdi-popup-flip]';
  const panel = panelRule(flip);
  assert.match(panel, /align-items: flex-end/);
  assert.match(panel, /--vivarcdi-address-row-top: auto/);
  assert.match(panel, /--vivarcdi-address-row-bottom: 19px/);
  const order = panelRule(`${flip} .UrlBar-UrlFieldWrapper > .observer`);
  assert.match(order, /flex-direction: column-reverse/);
  assert.match(panelRule(`${flip} .OmniDropdown`), /padding: 16px 10px 4px/);
});

test('open address shows the warning in place of the search icon and hides the loading counter', () => {
  const warning = ' .SiteInfoButton:is(.warning, .insecure)';
  const badge = panelRule(warning);
  [/visibility: visible/, /position: absolute/, /left: 17px/, /width: 22px/].forEach((declaration) => assert.match(badge, declaration));
  assert.match(panelRule(`${warning} > button`), /visibility: visible/);
  assert.match(panelRule(`${warning} .button-badge`), /display: none/);
  assert.match(panelRule(':has(.SiteInfoButton:is(.warning, .insecure)) [data-vivarcdi-address-edit-search]'), /display: none/);
  assert.match(panelRule(' .pageload-ticker'), /display: none/);
  const search = panelRule(' [data-vivarcdi-address-edit-search]');
  [/position: absolute/, /left: 20px/, /width: 16px/, /pointer-events: none/].forEach((declaration) => assert.match(search, declaration));
});
