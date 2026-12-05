import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ExtensionPinner } from '../../scripts/live/ExtensionPinner.js';
import { fakePage } from './fakes.js';

const FIXTURE = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'extension');

function fakeVivaldi(extensions: Array<{ id: string; name: string }>, calls: Array<[string, boolean]>): object {
  return {
    extensionActionUtils: {
      getToolbarExtensions: (callback: (list: object[]) => void): void => callback(extensions),
      setOnToolbar: (id: string, onToolbar: boolean): void => void calls.push([id, onToolbar]),
    },
  };
}

test('pins the loaded extensions to the toolbar', async () => {
  const names = ExtensionPinner.namesOf([FIXTURE]);
  const calls: Array<[string, boolean]> = [];
  const logs: string[] = [];
  const page = fakePage(
    fakeVivaldi(
      [
        { id: 'other', name: 'Another extension' },
        { id: 'fixture', name: names[0] ?? '' },
      ],
      calls,
    ),
  );
  const log = (message: string): void => void logs.push(message);

  await new ExtensionPinner(names, undefined, log).pin(page);

  assert.deepEqual(names, ['VivArcDi fixture extension']);
  assert.deepEqual(calls, [['fixture', true]]);
  assert.deepEqual(logs, ['Pinned to the toolbar: VivArcDi fixture extension']);

  const untouched = fakePage(fakeVivaldi([], calls));
  await new ExtensionPinner([], undefined, log).pin(untouched);

  assert.deepEqual(untouched.expressions, []);
});
