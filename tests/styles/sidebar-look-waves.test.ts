import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const compiled = (): string => sass.compile(`${STYLES}sidebar-look.scss`).css;
const GUARD = ':not(body[data-vivarcdi-wave] *)';
const LOOK = '#browser[data-vivarcdi-look]';

interface Rule {
  selector: string;
  body: string;
}

const rulesOf = (css: string): Rule[] => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));
const hiding = (css: string): Rule[] => rulesOf(css).filter(({ body }) => /display:\s*none\s*!important/.test(body));
const concerned = ({ selector }: Rule): boolean => /\.button-toolbar\.newtab|toolbar-spacer-flexible|tabbar-nested-buttons/.test(selector);

test('lets an active wave keep the new-tab button, spacers and nested row', () => {
  const rules = hiding(compiled());
  const newTab = rules.filter(({ selector }) => selector.includes('.button-toolbar.newtab'));
  const nested = rules.filter(({ selector }) => selector.includes('.tabbar-nested-buttons'));
  assert.equal(newTab.length, 1, 'one rule hides the new-tab button and the flexible spacers');
  assert.equal(nested.length, 1, 'one rule hides the nested row');
  for (const { selector } of [...newTab, ...nested]) {
    assert.ok(selector.startsWith(LOOK), selector);
    assert.ok(selector.endsWith(GUARD), selector);
    assert.equal(selector.split(GUARD).length, 2, selector);
  }
});

test('keeps hiding the new-tab button and spacers while no wave is chosen', () => {
  const rules = hiding(compiled());
  assert.ok(rules.some(({ selector }) => selector.includes('.button-toolbar.newtab') && selector.includes('.toolbar-spacer-flexible')));
  assert.ok(rules.some(({ selector }) => selector.includes('.tabbar-nested-buttons') && selector.includes(':has(')));
});

test('every compiled selector still starts with the look mark', () => {
  const selectors = rulesOf(compiled()).flatMap(({ selector }) => selector.split(/,\n/));
  assert.ok(selectors.length > 0);
  for (const selector of selectors) {
    if (!selector.startsWith('@')) {
      assert.ok(selector.trim().startsWith(LOOK), selector);
    }
  }
});

test('guards no rule that the wave does not concern', () => {
  const guarded = rulesOf(compiled()).filter(({ selector }) => selector.includes(GUARD));
  assert.ok(guarded.length > 0);
  for (const rule of guarded) {
    assert.ok(concerned(rule), rule.selector);
  }
});
