import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import * as sass from 'sass';

const SRC = fileURLToPath(new URL('../../src/', import.meta.url));
const LARGE_SUBJECT = /^(?:#browser|body|#tabs-tabbar-container|#tabs-container)(?![\w-])|\.resize(?![\w-])/;

interface PayloadConfig {
  styles: string[];
}

const styles = (): string[] => (JSON.parse(readFileSync(`${SRC}config.json`, 'utf8')) as PayloadConfig).styles;
const selectorsOf = (css: string): string[] => [...css.matchAll(/^\s*([^\s@}][^{]*)\{/gm)].flatMap(([, list]) => (list ?? '').split(/,\s*\n/)).map((selector) => selector.trim());

function compounds(selector: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const char of selector) {
    depth += Number(char === '(') - Number(char === ')');
    if (depth === 0 && /[\s>+~]/.test(char)) {
      parts.push('');
    } else {
      parts[parts.length - 1] += char;
    }
  }
  return parts.filter((part) => part !== '');
}

function outside(compound: string): string {
  let depth = 0;
  let kept = '';
  for (const char of compound) {
    depth += Number(char === '(');
    kept += depth === 0 ? char : '';
    depth -= Number(char === ')');
  }
  return kept;
}

const hasOnLargeSubject = (selector: string): boolean => compounds(selector).some((compound) => compound.includes(':has(') && LARGE_SUBJECT.test(outside(compound)));

test('no style rule puts :has on the window, the tab bar or the column', () => {
  const found = styles().flatMap((path) => selectorsOf(sass.compile(`${SRC}${path.replace(/\.css$/, '.scss')}`).css)
    .filter(hasOnLargeSubject)
    .map((selector) => `${path}: ${selector}`));
  assert.deepEqual(found, []);
});
