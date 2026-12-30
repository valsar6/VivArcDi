import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const compiled = (): string => sass.compile(`${STYLES}column-scroll.scss`).css;
const MARK = '#tabs-container[data-vivarcdi-column-scroll]';

function declarationsOf(css: string, selector: string): string {
  const rule = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].find(([, list]) => (list ?? '').split(',').some((item) => item.trim().endsWith(selector)));
  assert.ok(rule, `${selector} has a rule`);
  return rule[2] ?? '';
}

test('lets the folder section grow to its content', () => {
  const declarations = declarationsOf(compiled(), `${MARK} [data-vivarcdi-folders]`);
  assert.match(declarations, /max-height:\s*none/);
  assert.match(declarations, /overflow:\s*visible/);
});

test('keeps the tab strip frame at the height of its content', () => {
  const declarations = declarationsOf(compiled(), `${MARK} .resize[data-vivarcdi-strip-frame]`);
  assert.match(declarations, /flex:\s*0 0 100000px !important/);
  assert.doesNotMatch(declarations, /max-height/);
});

test('reserves the height of the overflowing tabs under the tab strip frame', () => {
  const css = compiled();
  assert.match(declarationsOf(css, `${MARK} .resize[data-vivarcdi-strip-frame]`), /margin-bottom:\s*var\(--vivarcdi-strip-overflow, 0\)/);
  assert.match(declarationsOf(css, `${MARK} .tab-strip`), /overflow:\s*visible\s*!important/);
});

test('every column scroll rule applies only under the mark', () => {
  const selectors = [...compiled().matchAll(/^([^\s@}][^{]*)\{/gm)].flatMap(([, list]) => (list ?? '').split(/,\n/)).map((selector) => selector.trim());
  assert.ok(selectors.length > 0);
  for (const selector of selectors) {
    assert.ok(selector.includes(MARK), selector);
  }
});

type Specificity = [number, number, number];

const VIVALDI_CLIP =
  '#browser #tabs-tabbar-container.left.tabs-hover-expand > #tabs-container:not(:has(:is(.button-popup,.menu,.OmniDropdown,.UrlBar-AddressField:focus-within,.UrlBar-SearchField:focus-within)))';
const VIVALDI_CLIP_RIGHT = VIVALDI_CLIP.replace('.left.', '.right.');
const POPUP = ':is(.toolbar-tabbar-before, .toolbar-tabbar-after) .UrlBar-AddressField .button-popup';
const HOVER_RULE = '.tabs-hover-expand';

function closing(text: string, open: number): number {
  let depth = 0;
  for (let index = open; index < text.length; index += 1) {
    depth += text[index] === '(' ? 1 : text[index] === ')' ? -1 : 0;
    if (depth === 0) {
      return index;
    }
  }
  throw new Error(`unbalanced parenthesis in ${text}`);
}

function topLevel(text: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < text.length; index += 1) {
    depth += text[index] === '(' ? 1 : text[index] === ')' ? -1 : 0;
    if (text[index] === ',' && depth === 0) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  return [...parts, text.slice(start)];
}

function strongest(list: string): Specificity {
  return topLevel(list)
    .map(specificityOf)
    .reduce((best, item) => (compare(item, best) > 0 ? item : best), [0, 0, 0] as Specificity);
}

function step(selector: string, index: number): { weight: Specificity; next: number } {
  const rest = selector.slice(index);
  const pseudo = /^:{1,2}([a-z-]+)/.exec(rest);
  if (pseudo && rest[pseudo[0].length] === '(') {
    const end = closing(selector, index + pseudo[0].length);
    const inner = selector.slice(index + pseudo[0].length + 1, end);
    return { weight: ['is', 'not', 'has'].includes(pseudo[1] ?? '') ? strongest(inner) : [0, 1, 0], next: end + 1 };
  }
  const found = /^:{1,2}[a-z-]+|^\.[\w-]+|^\[[^\]]*\]/.exec(rest);
  if (found) {
    return { weight: [0, 1, 0], next: index + found[0].length };
  }
  const id = /^#[\w-]+/.exec(rest);
  if (id) {
    return { weight: [1, 0, 0], next: index + id[0].length };
  }
  const tag = /^[a-zA-Z][\w-]*/.exec(rest);
  return tag ? { weight: [0, 0, 1], next: index + tag[0].length } : { weight: [0, 0, 0], next: index + 1 };
}

function specificityOf(selector: string): Specificity {
  const total: Specificity = [0, 0, 0];
  for (let index = 0; index < selector.length; ) {
    const { weight, next } = step(selector, index);
    total[0] += weight[0];
    total[1] += weight[1];
    total[2] += weight[2];
    index = next;
  }
  return total;
}

function compare(left: Specificity, right: Specificity): number {
  return left[0] - right[0] || left[1] - right[1] || left[2] - right[2];
}

function hoverRule(css: string): { selector: string; body: string } {
  const rule = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].find(([, list]) => (list ?? '').includes(HOVER_RULE));
  assert.ok(rule, 'a rule for the hover expand bar exists');
  return { selector: (rule[1] ?? '').trim(), body: rule[2] ?? '' };
}

test('column scroll beats the hover expand clip with no popup open', () => {
  const { selector, body } = hoverRule(compiled());
  assert.match(body, /overflow:\s*hidden auto/);
  assert.deepEqual(specificityOf(VIVALDI_CLIP), [3, 4, 0]);
  for (const clip of [VIVALDI_CLIP, VIVALDI_CLIP_RIGHT]) {
    assert.ok(compare(specificityOf(selector), specificityOf(clip)) > 0, `${selector} must outweigh ${clip}`);
  }
  assert.ok(selector.includes(MARK), selector);
  assert.match(selector, /:is\(\.left, \.right\)/);
});

test('column scroll hover rule does not mention the popup', () => {
  const { selector } = hoverRule(compiled());
  assert.equal(selector.includes(':has('), false, selector);
  assert.equal(selector.includes(POPUP), false, selector);
});

const compiledOf = (name: string): string => sass.compile(`${STYLES}${name}.scss`).css;
const noDragSelectors = (css: string): string[] =>
  [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)]
    .filter(([, , body]) => /-webkit-app-region:\s*no-drag/.test(body ?? ''))
    .flatMap(([, list]) => (list ?? '').split(/,\s*\n/).map((selector) => selector.trim()));

test('the fixed top and bottom of the sidebar take the press', () => {
  const toolbars = noDragSelectors(compiled());
  for (const mark of ['[data-vivarcdi-fixed-top]', '[data-vivarcdi-fixed-bottom]']) {
    for (const control of ['button', 'input', '.UrlBar-AddressField']) {
      assert.ok(toolbars.some((selector) => selector.includes(MARK) && selector.includes(mark) && selector.includes(control)), `${mark} ${control}`);
    }
  }
  assert.ok(noDragSelectors(compiledOf('base')).some((selector) => selector.includes('[data-vivarcdi-anchor]')));
  assert.ok(noDragSelectors(compiledOf('single-column')).some((selector) => selector.endsWith('[data-vivarcdi-library-footer]')));
});

test('the popups of the top toolbar stay above the tiles and the bottom of the sidebar', () => {
  const css = compiled();
  const layerOf = (selector: string): number => Number(/z-index:\s*(\d+)/.exec(declarationsOf(css, `${MARK} > ${selector}`))?.[1]);
  const toolbar = layerOf('[data-vivarcdi-fixed-top]');
  assert.ok(toolbar > layerOf('[data-vivarcdi-anchor=top]'));
  assert.ok(toolbar > layerOf('[data-vivarcdi-fixed-bottom]'));
});

test('the bottom toolbar ends at the edge of the column with no margin of its own', () => {
  const declarations = declarationsOf(compiled(), `${MARK} > [data-vivarcdi-fixed-bottom]`);
  assert.match(declarations, /margin-block:\s*auto 0/);
});

test('the fixed ends of the sidebar continue the gradient of the window', () => {
  const css = compiled();
  for (const selector of ['> [data-vivarcdi-fixed-top]', '> [data-vivarcdi-anchor=top]', '> [data-vivarcdi-fixed-bottom]']) {
    const declarations = declarationsOf(css, `${MARK} ${selector}`);
    assert.match(declarations, /background-color:\s*var\(--vivarcdi-space, var\(--colorBg, #fff\)\)/);
    assert.match(declarations, /background-image:\s*var\(--vivarcdi-grain, none\), var\(--vivarcdi-gradient, none\)/);
    assert.match(declarations, /background-size:\s*128px 128px, auto/);
    assert.match(declarations, /background-attachment:\s*fixed/);
  }
});

test('only the rows keep clear of the fixed ends when the list scrolls to them', () => {
  const css = compiled();
  const column = declarationsOf(css, MARK);
  assert.doesNotMatch(column, /scroll-padding/);
  assert.match(column, /overflow-anchor:\s*none/);
  assert.match(
    declarationsOf(css, `${MARK} .tab-strip .tab-wrapper`),
    /scroll-margin-block:\s*var\(--vivarcdi-fixed-top-end, 0\) var\(--vivarcdi-fixed-bottom-end, 0\)/,
  );
});
