import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const compiled = (): string => sass.compile(`${STYLES}sidebar-look.scss`).css;
const GUARD = ':not([data-vivarcdi-wave])';

interface Rule {
  selector: string;
  body: string;
}

const rulesOf = (css: string): Rule[] => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, selector, body]) => ({ selector: (selector ?? '').trim(), body: body ?? '' }));
const hiding = (css: string): Rule[] => rulesOf(css).filter(({ body }) => /display:\s*none\s*!important/.test(body));

test('lets an active wave keep the new-tab button, spacers and nested row', () => {
  const rules = hiding(compiled());
  const newTab = rules.filter(({ selector }) => selector.includes('.button-toolbar.newtab') || selector.includes('.toolbar-spacer-flexible'));
  const nested = rules.filter(({ selector }) => selector.includes('.tabbar-nested-buttons'));
  assert.ok(newTab.length > 0, 'a rule hides the new-tab button and the flexible spacers');
  assert.ok(nested.length > 0, 'a rule hides the nested row');
  for (const { selector } of [...newTab, ...nested]) {
    assert.ok(selector.includes(`body${GUARD}`) || selector.includes(`html${GUARD}`) || selector.includes(`#browser${GUARD}`), selector);
  }
});

test('keeps hiding the new-tab button and spacers while no wave is chosen', () => {
  const rules = hiding(compiled());
  assert.ok(rules.some(({ selector }) => selector.includes('.button-toolbar.newtab') && selector.includes(GUARD)));
  assert.ok(rules.some(({ selector }) => selector.includes('.tabbar-nested-buttons') && selector.includes(GUARD)));
});

test('guards no rule that the wave does not concern', () => {
  const guarded = rulesOf(compiled()).filter(({ selector }) => selector.includes(GUARD));
  assert.ok(guarded.length > 0);
  for (const { selector } of guarded) {
    assert.match(selector, /newtab|toolbar-spacer-flexible|tabbar-nested-buttons/);
  }
});
