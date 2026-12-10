import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const SRC = fileURLToPath(new URL('../../src/', import.meta.url));

interface PayloadConfig {
  styles: string[];
}

const styles = (): string[] => (JSON.parse(readFileSync(`${SRC}config.json`, 'utf8')) as PayloadConfig).styles;
const selectorsOf = (css: string): string[] => [...css.matchAll(/^\s*([^\s@}][^{]*)\{/gm)].flatMap(([, list]) => (list ?? '').split(/,\s*\n/)).map((selector) => selector.trim());

const COMBINATOR_OF: Record<string, string> = { '>': 'child', '+': 'sibling', '~': 'general' };

function compoundsOf(selector: string): Array<{ combinator: string; compound: string }> {
  const parts: Array<{ combinator: string; compound: string }> = [];
  let compound = '';
  let combinator = 'none';
  let depth = 0;
  for (const char of selector) {
    depth += Number(char === '(') - Number(char === ')');
    if (depth !== 0 || !/[\s>+~]/.test(char)) {
      compound += char;
      continue;
    }
    if (compound !== '') {
      parts.push({ combinator, compound });
      compound = '';
      combinator = 'none';
    }
    combinator = COMBINATOR_OF[char] ?? (combinator === 'none' ? 'descendant' : combinator);
  }
  if (compound !== '') { parts.push({ combinator, compound }); }
  return parts;
}

const onAnyDescendant = (selector: string): boolean => compoundsOf(selector).some(({ combinator, compound }) => compound.startsWith(':has(') && (combinator === 'descendant' || combinator === 'none'));

test('no style rule puts :has on any descendant', () => {
  const found = styles().flatMap((path) => selectorsOf(sass.compile(`${SRC}${path.replace(/\.css$/, '.scss')}`).css)
    .filter(onAnyDescendant)
    .map((selector) => `${path}: ${selector}`));
  assert.deepEqual(found, []);
});
