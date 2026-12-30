import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BridgeCaller } from '../../src/settings/BridgeCaller.js';
import { WindowColorsClient } from '../../src/settings/WindowColorsClient.js';

const COLORS = { space: '#ead0dd', ink: '#212121', gradient: '', highlight: '#a35fc0' };

function clientOver(answer: unknown): { client: WindowColorsClient; calls: unknown[]; push: (message: Record<string, unknown>) => void } {
  const calls: unknown[] = [];
  let listener: (message: Record<string, unknown>) => void = () => undefined;
  const caller = {
    call: (...args: unknown[]): Promise<unknown> => {
      calls.push(args);
      return Promise.resolve(answer);
    },
    listen: (type: string, added: typeof listener): (() => void) => {
      calls.push([type]);
      listener = added;
      return (): void => undefined;
    },
  } as unknown as BridgeCaller;
  return { client: new WindowColorsClient(caller), calls, push: (message): void => listener(message) };
}

test('asks the window for its colors', async () => {
  const { client, calls } = clientOver(COLORS);
  assert.deepEqual(await client.read(), COLORS);
  assert.deepEqual(calls, [['window-colors', 'read']]);
});

test('takes only colors from the window', async () => {
  const { client, push } = clientOver({ space: 1 });
  await assert.rejects(client.read(), /no colors/);
  const heard: unknown[] = [];
  client.onChange((colors) => void heard.push(colors));
  push({ colors: { space: 1 } });
  push({ colors: COLORS });
  assert.deepEqual(heard, [COLORS]);
});
