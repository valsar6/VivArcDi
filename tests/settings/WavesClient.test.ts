import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BridgeCaller, BridgeCallError } from '../../src/settings/BridgeCaller.js';
import type { PageRuntime } from '../../src/settings/BridgeCaller.js';
import { WavesClient } from '../../src/settings/WavesClient.js';
import { BRIDGE_PORT_NAME } from '../../src/modules/settingspage/bridge/BridgeProtocol.js';

class FakePageRuntime implements PageRuntime {
  public sent: unknown[] = [];
  public pushes: Array<(message: unknown) => void> = [];
  public ports: string[] = [];
  public lastError: { message?: string } | undefined = undefined;
  constructor(private reply: unknown) {}
  public sendMessage = (message: unknown, callback: (reply: unknown) => void): void => (this.sent.push(message), callback(this.reply));
  public connect = (info: { name: string }): ReturnType<PageRuntime['connect']> => {
    this.ports.push(info.name);
    return {
      postMessage: (): void => undefined,
      onMessage: { addListener: (listener: (message: unknown) => void): void => void this.pushes.push(listener) },
      onDisconnect: { addListener: (): void => undefined },
    };
  };
}

test('sends each call on the waves channel and returns the value of the reply', async () => {
  const runtime = new FakePageRuntime({ ok: true, value: 'swell' });
  const client = new WavesClient(new BridgeCaller(runtime));
  assert.equal(await client.current(), 'swell');
  await client.choose('ripple', { confirmed: true });
  assert.deepEqual(runtime.sent, [{ vivarcdi: 'waves', call: 'current' }, { id: 'ripple', confirmed: true, vivarcdi: 'waves', call: 'choose' }]);
});

test('turns an error reply into an error with its name and message', async () => {
  const runtime = new FakePageRuntime({ ok: false, error: 'unavailable', message: 'not published' });
  const client = new WavesClient(new BridgeCaller(runtime));
  await assert.rejects(client.waves(), (error: unknown) => error instanceof BridgeCallError && error.kind === 'unavailable' && error.message === 'not published');
  assert.equal(await client.available(), false);
});

test('opens one port and passes the changes of the current wave to the listeners', () => {
  const runtime = new FakePageRuntime(undefined);
  const client = new WavesClient(new BridgeCaller(runtime));
  const seen: Array<string | null> = [];
  client.onChange((current) => void seen.push(current));
  client.onChange(() => undefined);
  runtime.pushes.forEach((push) => push({ vivarcdi: 'waves-changed', current: 'swell' }));
  runtime.pushes.forEach((push) => push({ vivarcdi: 'other', current: 'x' }));
  assert.deepEqual(runtime.ports, [BRIDGE_PORT_NAME]);
  assert.deepEqual(seen, ['swell']);
});

test('refuses a runtime that cannot send messages or open a port', () => {
  assert.equal(BridgeCaller.over(undefined), null);
  assert.equal(BridgeCaller.over({ sendMessage: (): void => undefined }), null);
});
