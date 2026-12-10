import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const STYLES = fileURLToPath(new URL('../../src/styles/', import.meta.url));
const ANCHOR = '[data-vivarcdi-anchor]';
const COLUMN_HOST = `#browser[data-vivarcdi-active]:is(.tabs-left, .tabs-right) ${ANCHOR}`;
const COLUMN_RULES = ['flex: none', 'box-sizing: border-box', 'width: 100%', 'min-width: 0', 'max-width: 100%', 'contain: inline-size'];

interface Rule {
  selectors: string[];
  body: string;
}

const rules = (): Rule[] =>
  [...sass.compile(`${STYLES}base.scss`).css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map(([, list, body]) => ({
    selectors: (list ?? '').split(/,\n/).map((selector) => selector.trim()),
    body: body ?? '',
  }));

const aboutHost = (rule: Rule): boolean => rule.selectors.some((selector) => selector.endsWith(ANCHOR));

test('the anchor keeps its column rules in a vertical bar', () => {
  const column = rules().filter((rule) => rule.selectors.includes(COLUMN_HOST));
  assert.equal(column.length, 1);
  for (const declaration of COLUMN_RULES) {
    assert.ok(column[0]?.body.includes(`${declaration};`), `the host declares ${declaration}`);
  }
});

test('no rule gives the anchor a width outside a vertical bar', () => {
  const sizing = rules().filter((rule) => aboutHost(rule) && /\b(width|flex|contain)\s*:/.test(rule.body));
  assert.deepEqual(sizing.flatMap((rule) => rule.selectors), [COLUMN_HOST]);
});
