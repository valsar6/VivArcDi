import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stagedUpdate } from '../../scripts/live/StagedUpdate.js';

const reading = (names: string[]) => async (): Promise<string[]> => names;

test('a clean Application folder stages nothing', async () => {
  const names = ['8.3.4191.44', 'vivaldi.exe', 'vivaldi_proxy.exe', 'Dictionaries'];
  assert.deepEqual(await stagedUpdate('/lab/Application', '8.3.4191.44', reading(names)), []);
});

test('another version folder and the new executables are staged', async () => {
  const names = ['8.3.4191.44', '8.3.4191.64', 'new_vivaldi.exe', 'new_vivaldi_proxy.exe', 'vivaldi.exe'];
  assert.deepEqual(await stagedUpdate('/lab/Application', '8.3.4191.44', reading(names)), ['8.3.4191.64', 'new_vivaldi.exe', 'new_vivaldi_proxy.exe']);
});

test('the folder read is the one given', async () => {
  const seen: string[] = [];
  await stagedUpdate('/lab/Application', '1.2.3.4', async (path) => (seen.push(path), []));
  assert.deepEqual(seen, ['/lab/Application']);
});
