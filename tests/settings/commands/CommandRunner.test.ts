import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommandRunner } from '../../../src/settings/commands/CommandRunner.js';
import { FakeCommand, FakeView, quietLogger } from './fakes.js';

test('runs a command only when it is available', async () => {
  const runner = new CommandRunner(quietLogger().logger);
  const refused = new FakeCommand({ kind: 'done' }, 'Not here.');
  const view = new FakeView();
  const outcome = await runner.run(refused, view);
  assert.deepEqual(outcome, { kind: 'refused', message: 'Not here.' });
  assert.deepEqual(refused.calls, []);
  assert.deepEqual(view.shown, ['Not here.']);
  const open = new FakeCommand({ kind: 'done' });
  await runner.run(open, new FakeView());
  assert.deepEqual(open.calls, ['execute']);
});

test('puts the switch back when the command fails', async () => {
  const runner = new CommandRunner(quietLogger().logger);
  const outcomes = [{ kind: 'failed', message: 'x' }, { kind: 'private', message: 'y' }, { kind: 'done' }] as const;
  const restored: number[] = [];
  for (const outcome of outcomes) {
    const view = new FakeView();
    await runner.run(new FakeCommand(outcome), view);
    restored.push(view.restored);
  }
  assert.deepEqual(restored, [1, 1, 0]);
  const refused = new FakeView();
  await runner.run(new FakeCommand({ kind: 'done' }, 'No.'), refused);
  assert.equal(refused.restored, 1);
});

test('shows the outcome message once', async () => {
  const runner = new CommandRunner(quietLogger().logger);
  const cases = [
    { outcome: { kind: 'done', message: 'Copied' }, shown: ['Copied'] },
    { outcome: { kind: 'done' }, shown: [''] },
    { outcome: { kind: 'failed', message: 'Broke' }, shown: ['Broke'] },
    { outcome: { kind: 'private', message: 'Private' }, shown: ['Private'] },
  ] as const;
  for (const { outcome, shown } of cases) {
    const view = new FakeView();
    await runner.run(new FakeCommand(outcome), view);
    assert.deepEqual(view.shown, shown);
  }
});

test('calls undo only after a failure', async () => {
  const { logger, sink } = quietLogger();
  const runner = new CommandRunner(logger);
  const calls: string[][] = [];
  for (const outcome of [{ kind: 'done' }, { kind: 'private', message: 'p' }, { kind: 'failed', message: 'f' }] as const) {
    const command = new FakeCommand(outcome);
    await runner.run(command, new FakeView());
    calls.push(command.calls);
  }
  assert.deepEqual(calls, [['execute'], ['execute'], ['execute', 'undo']]);
  const broken = new FakeCommand({ kind: 'failed', message: 'f' }, null, new Error('no undo'));
  const view = new FakeView();
  assert.deepEqual(await runner.run(broken, view), { kind: 'failed', message: 'f' });
  assert.equal(view.restored, 1);
  assert.ok(sink.lines.some((line) => line[0] === 'warn'));
});

test('turns a rejected execute into a failed outcome', async () => {
  const runner = new CommandRunner(quietLogger().logger);
  const view = new FakeView();
  const command = new FakeCommand(new Error('Disk full'));
  assert.deepEqual(await runner.run(command, view), { kind: 'failed', message: 'Disk full' });
  assert.deepEqual(command.calls, ['execute', 'undo']);
  assert.deepEqual(view.shown, ['Disk full']);
  const bare = new FakeView();
  assert.deepEqual(await runner.run(new FakeCommand(new Error('')), bare), { kind: 'failed', message: 'The action could not be done.' });
});
