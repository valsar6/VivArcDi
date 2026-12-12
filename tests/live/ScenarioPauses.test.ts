import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const FOLDER = join(dirname(fileURLToPath(import.meta.url)), 'scenarios');
const LIMIT_MS = 500;
const CONSTANT = /(export )?const ([A-Z][A-Z0-9_]*)(?::\s*\w+)? = ([\d_\s*/+().A-Z-]+);/g;
const PAUSE = /(?:setTimeout\(\s*[\w.]+\s*,|\bpause\(|\bsleep\()\s*([^)]+?)\s*\)/g;
const TOKEN = /\s*(\d[\d_]*|[A-Z][A-Z0-9_]*|[-+*/()])/y;

type Constants = Map<string, number>;

const EXCEPTIONS: readonly string[] = [
  'seededWorkspace.ts: STEADY_MS',
  'sidebarTransitions.ts: SAMPLE_MS * SAMPLES',
];

class Arithmetic {
  #tokens: string[];
  #constants: Constants;
  #at = 0;

  constructor(expression: string, constants: Constants) {
    this.#tokens = [];
    TOKEN.lastIndex = 0;
    for (let match = TOKEN.exec(expression); match !== null; match = TOKEN.exec(expression)) {
      this.#tokens.push(match[1] ?? '');
    }
    this.#constants = constants;
  }

  public value(): number | null {
    const total = this.#sum();
    return this.#at === this.#tokens.length && Number.isFinite(total) ? total : null;
  }

  #sum(): number {
    let total = this.#product();
    while (this.#tokens[this.#at] === '+' || this.#tokens[this.#at] === '-') {
      const minus = this.#tokens[this.#at++] === '-';
      total += minus ? -this.#product() : this.#product();
    }
    return total;
  }

  #product(): number {
    let total = this.#factor();
    while (this.#tokens[this.#at] === '*' || this.#tokens[this.#at] === '/') {
      const divide = this.#tokens[this.#at++] === '/';
      total = divide ? total / this.#factor() : total * this.#factor();
    }
    return total;
  }

  #factor(): number {
    const token = this.#tokens[this.#at++] ?? '';
    if (token === '(') {
      const inner = this.#sum();
      this.#at += 1;
      return inner;
    }
    return /^\d/.test(token) ? Number(token.replace(/_/g, '')) : (this.#constants.get(token) ?? Number.NaN);
  }
}

function valueOf(expression: string, constants: Constants): number | null {
  return new Arithmetic(expression.replace(/[${}]/g, ''), constants).value();
}

function sharedConstants(sources: Iterable<string>): Constants {
  const shared: Constants = new Map();
  for (const source of sources) {
    for (const match of source.matchAll(CONSTANT)) {
      const value = match[1] === undefined ? null : valueOf(match[3] ?? '', shared);
      if (value !== null) {
        shared.set(match[2] ?? '', value);
      }
    }
  }
  return shared;
}

function longPausesOf(file: string, source: string, shared: Constants): string[] {
  const constants = new Map(shared);
  for (const match of source.matchAll(CONSTANT)) {
    const value = valueOf(match[3] ?? '', constants);
    if (value !== null) {
      constants.set(match[2] ?? '', value);
    }
  }
  return [...source.matchAll(PAUSE)]
    .map((match) => ({ expression: match[1] ?? '', value: valueOf(match[1] ?? '', constants) }))
    .filter(({ value }) => value !== null && value > LIMIT_MS)
    .map(({ expression, value }) => `${file}: ${expression} = ${value} ms`);
}

test('scenarios hold no long fixed pause', () => {
  const sources = new Map(readdirSync(FOLDER).filter((file) => file.endsWith('.ts')).map((file) => [file, readFileSync(join(FOLDER, file), 'utf8')]));
  const shared = sharedConstants(sources.values());
  const found = [...sources].flatMap(([file, source]) => longPausesOf(file, source, shared));
  assert.deepEqual(found.filter((pause) => !EXCEPTIONS.some((name) => pause.startsWith(name))), []);
});
