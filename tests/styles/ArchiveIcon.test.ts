import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const FOOTER = '[data-vivarcdi-archive-footer]';
const read = (name: string): string => readFileSync(`${STYLES}${name}`, 'utf8');

interface Rule {
  selector: string;
  body: string;
}

function rules(name: string): Rule[] {
  const css = sass.compile(`${STYLES}${name}`).css;
  return [...css.matchAll(/^([^\s@}][^{]*)\{([^}]*)\}/gm)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));
}

const footerRules = (): Rule[] => rules('today.scss').filter((rule) => rule.selector.includes(FOOTER));
const buttonRules = (): Rule[] => footerRules().filter((rule) => / button/.test(rule.selector));

test('archive icon button uses size tokens', () => {
  const tokens = read('_tokens.scss');
  assert.ok(tokens.includes('$archive-button-size: 28px;'), '$archive-button-size is defined as 28px');
  assert.ok(tokens.includes('$archive-icon-size: 18px;'), '$archive-icon-size is defined as 18px');
  assert.ok(read('today.scss').includes('@include bottom-button;'), 'the footer takes the bottom button look');
  const source = read('_bottom-button.scss');
  assert.ok(source.includes('$archive-button-size'), '$archive-button-size is used');
  assert.ok(source.includes('$archive-icon-size'), '$archive-icon-size is used');
  const button = buttonRules().find((rule) => /button$/.test(rule.selector));
  assert.ok(button, 'the footer button has a rule');
  assert.match(button.body, /width: 28px;/);
  assert.match(button.body, /height: 28px;/);
  const icon = buttonRules().find((rule) => /svg$/.test(rule.selector));
  assert.ok(icon, 'the footer icon has a rule');
  assert.match(icon.body, /width: 18px;/);
  assert.match(icon.body, /height: 18px;/);
});

test('archive footer has no label rules', () => {
  const list = footerRules();
  assert.ok(list.length > 0);
  for (const rule of list) {
    assert.equal(rule.selector.includes('::before'), false, rule.selector);
    assert.equal(/\bmask\b/.test(rule.body), false, `${rule.selector} has a mask`);
    assert.equal(/font-size: 0\b/.test(rule.body), false, `${rule.selector} hides a label`);
    assert.equal(/width: 100%/.test(rule.body), false, `${rule.selector} is full width`);
  }
  assert.equal(read('_tokens.scss').includes('$archive-glyph'), false);
});

test('compact tab bar leaves the archive footer alone', () => {
  assert.equal(rules('compact-tab-bar.scss').some((rule) => rule.selector.includes('archive-footer')), false);
  assert.equal(read('compact-tab-bar.scss').includes('$archive-footer'), false);
});

test('archive icon button follows the theme', () => {
  const list = buttonRules();
  const states = (state: string): Rule[] => list.filter((rule) => rule.selector.includes(state));
  assert.ok(states(':hover').length > 0, 'hover is defined');
  assert.ok(states(':focus-visible').length > 0, 'focus is defined');
  for (const rule of [...states(':hover'), ...states(':focus-visible')].filter((candidate) => candidate.body.includes('background-color'))) {
    assert.match(rule.body, /color-mix\(.*var\(--colorFg/);
  }
  assert.ok(states(':focus-visible').some((rule) => /outline: [^;]*var\(/.test(rule.body)), 'the focus ring uses a variable');
  for (const rule of footerRules()) {
    const fixed = rule.body.replace(/var\([^()]*\)/g, 'var');
    assert.equal(/#[0-9a-f]{3,8}\b|rgba?\(/i.test(fixed), false, `${rule.selector} has a fixed color`);
  }
});

test('archive icon button is aligned to the start', () => {
  const footer = footerRules().find((rule) => rule.selector.endsWith(FOOTER));
  assert.ok(footer, 'the footer has a rule');
  assert.match(footer.body, /align-self: flex-start;/);
  assert.equal(/justify-content: center/.test(footer.body), false);
  for (const name of ['today.scss', 'compact-tab-bar.scss']) {
    for (const rule of rules(name).filter((candidate) => candidate.selector.includes(FOOTER))) {
      assert.equal(/margin(-inline)?: (0 )?auto|text-align: center/.test(rule.body), false, `${name} ${rule.selector} centers`);
    }
  }
});
