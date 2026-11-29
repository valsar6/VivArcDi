import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CopyTextCommand } from '../../../src/settings/commands/CopyTextCommand.js';
import { quietLogger } from './fakes.js';

test('copies the text and reports Copied', async () => {
  const copied: string[] = [];
  const copier = { write: (text: string): Promise<void> => Promise.resolve(void copied.push(text)) };
  const outcome = await new CopyTextCommand(copier, 'report', quietLogger().logger).execute();
  assert.deepEqual(outcome, { kind: 'done', message: 'Copied' });
  assert.deepEqual(copied, ['report']);
});

test('reports Copy failed and logs one warning when the copy is refused', async () => {
  const { logger, sink } = quietLogger();
  const copier = { write: (): Promise<void> => Promise.reject(new Error('denied')) };
  const outcome = await new CopyTextCommand(copier, 'report', logger).execute();
  assert.deepEqual(outcome, { kind: 'failed', message: 'Copy failed' });
  assert.equal(sink.lines.filter((line) => line[0] === 'warn').length, 1);
});
