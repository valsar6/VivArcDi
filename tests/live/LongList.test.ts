import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Driver } from '../../scripts/live/Driver.js';
import { LONG_LIST } from './fixtures/40-tabs.js';
import { withLongList } from './scenarios/addressPopups.js';
import { openTabs } from './scenarios/column.js';

const FOLDER = join(dirname(fileURLToPath(import.meta.url)), 'scenarios');
const TAB_COUNT = 40;

function recordingDriver(): { driver: Driver; expressions: string[] } {
  const expressions: string[] = [];
  const driver = {
    selector: (name: string): string => `.${name}`,
    evaluate: async (expression: string): Promise<unknown> => void expressions.push(expression),
    waitFor: async (): Promise<void> => undefined,
  } as unknown as Driver;
  return { driver, expressions };
}

test('the long list is built once for the spec 105 scenarios', async () => {
  const again = (await import('./fixtures/40-tabs.js')).LONG_LIST;
  assert.equal(again, LONG_LIST);
  assert.equal(LONG_LIST.length, TAB_COUNT);
  assert.equal(new Set(LONG_LIST).size, TAB_COUNT);
  const { driver, expressions } = recordingDriver();
  await openTabs(driver);
  const created = expressions.find((expression) => expression.includes('chrome.tabs.create')) ?? '';
  assert.ok(created.includes(JSON.stringify(LONG_LIST)));
  const inline = readdirSync(FOLDER).filter((file) => /about:blank#tab-/.test(readFileSync(join(FOLDER, file), 'utf8')));
  assert.deepEqual(inline, []);
});

test('a scenario leaves the long list as it found it', async () => {
  const before = [...LONG_LIST];
  const { driver } = recordingDriver();
  await withLongList(driver, async () => {
    assert.throws(() => (LONG_LIST as string[]).push('about:blank#extra'), TypeError);
    assert.throws(() => ((LONG_LIST as string[])[0] = 'about:blank#changed'), TypeError);
  });
  assert.deepEqual(LONG_LIST, before);
  assert.ok(Object.isFrozen(LONG_LIST));
});
