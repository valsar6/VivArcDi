import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BridgeListener } from '../../../src/modules/settingspage/BridgeListener.js';
import type { WindowRuntime } from '../../../src/modules/settingspage/BridgeListener.js';
import { WAVES_SERVICE_KEY, WavesBridge } from '../../../src/modules/settingspage/WavesBridge.js';
import type { WavesService } from '../../../src/modules/settingspage/WavesBridge.js';
import { BRIDGE_PORT_NAME } from '../../../src/modules/settingspage/bridge/BridgeProtocol.js';
import type { BridgeReply } from '../../../src/modules/settingspage/bridge/BridgeProtocol.js';

type MessageListener = (message: unknown, sender: unknown, reply: (reply: BridgeReply) => void) => boolean;

class FakePort {
  public sent: unknown[] = [];
  public disconnects: Array<() => void> = [];
  constructor(public name: string) {}
  public postMessage = (message: unknown): void => void this.sent.push(message);
  public onMessage = { addListener: (): void => undefined };
  public onDisconnect = { addListener: (listener: () => void): void => void this.disconnects.push(listener) };
}

class FakeRuntime implements WindowRuntime {
  public messages: MessageListener[] = [];
  public connects: Array<(port: FakePort) => void> = [];
  public onMessage = {
    addListener: (listener: MessageListener): void => void this.messages.push(listener),
    removeListener: (listener: MessageListener): void => void (this.messages = this.messages.filter((known) => known !== listener)),
  };
  public onConnect = {
    addListener: (listener: (port: FakePort) => void): void => void this.connects.push(listener),
    removeListener: (listener: (port: FakePort) => void): void => void (this.connects = this.connects.filter((known) => known !== listener)),
  };
  public ask(message: unknown): Promise<BridgeReply | 'ignored'> {
    return new Promise((resolve) => {
      const answered = this.messages.map((listener) => listener(message, {}, resolve));
      if (!answered.some(Boolean)) {
        resolve('ignored');
      }
    });
  }
}

class FakeService implements WavesService {
  public waves = [{ id: 'ripple', name: 'Ripple', italianName: 'Increspatura', icon: '', keepsCopy: true, preview: { before: [], after: [] } }];
  public chosen: Array<[string, boolean]> = [];
  public listeners: Array<(current: string | null) => void> = [];
  public confirmation = false;
  public current = (): string | null => 'ripple';
  public needsConfirmation = (id: string): boolean => {
    if (id !== 'ripple' && id !== 'swell') {
      throw new Error(`there is no wave "${id}"`);
    }
    return this.confirmation;
  };
  public choose = (id: string, choice: { confirmed: boolean }): Promise<void> =>
    this.confirmation && !choice.confirmed ? Promise.reject(new Error('needs a confirmation')) : (this.chosen.push([id, choice.confirmed]), Promise.resolve());
  public onChange = (listener: (current: string | null) => void): (() => void) => {
    this.listeners.push(listener);
    return (): void => void (this.listeners = this.listeners.filter((known) => known !== listener));
  };
}

function setUp(service?: FakeService): { runtime: FakeRuntime; bridge: WavesBridge; listener: BridgeListener; host: object } {
  const host = {};
  if (service !== undefined) {
    Reflect.set(host, WAVES_SERVICE_KEY, service);
  }
  const runtime = new FakeRuntime();
  const listener = new BridgeListener();
  const bridge = new WavesBridge(listener, host);
  bridge.start();
  listener.attach(runtime);
  return { runtime, bridge, listener, host };
}

test('answers the list, the current wave and the confirmation flag from the service', async () => {
  const service = new FakeService();
  const { runtime } = setUp(service);
  assert.deepEqual(await runtime.ask({ vivarcdi: 'waves', call: 'list' }), { ok: true, value: service.waves });
  assert.deepEqual(await runtime.ask({ vivarcdi: 'waves', call: 'current' }), { ok: true, value: 'ripple' });
  assert.deepEqual(await runtime.ask({ vivarcdi: 'waves', call: 'needsConfirmation', id: 'ripple' }), { ok: true, value: false });
});

test('answers an error when the confirmation of an unknown wave is asked', async () => {
  const { runtime } = setUp(new FakeService());
  const message = 'there is no wave "tsunami"';
  assert.deepEqual(await runtime.ask({ vivarcdi: 'waves', call: 'needsConfirmation', id: 'tsunami' }), { ok: false, error: 'failed', message });
});

test('chooses a wave with the confirmation the page sends', async () => {
  const service = new FakeService();
  const { runtime } = setUp(service);
  await runtime.ask({ vivarcdi: 'waves', call: 'choose', id: 'swell', confirmed: true });
  await runtime.ask({ vivarcdi: 'waves', call: 'choose', id: 'ripple' });
  assert.deepEqual(service.chosen, [['swell', true], ['ripple', false]]);
});

test('answers a readable error when the service refuses a choice', async () => {
  const service = new FakeService();
  service.confirmation = true;
  const { runtime } = setUp(service);
  assert.deepEqual(await runtime.ask({ vivarcdi: 'waves', call: 'choose', id: 'swell' }), { ok: false, error: 'failed', message: 'needs a confirmation' });
});

test('answers unavailable when the service is not published', async () => {
  const { runtime } = setUp();
  const reply = await runtime.ask({ vivarcdi: 'waves', call: 'list' });
  assert.equal(reply === 'ignored' || reply.ok, false);
  assert.equal((reply as { error: string }).error, 'unavailable');
});

test('answers an unknown call with an error and ignores other channels', async () => {
  const { runtime } = setUp(new FakeService());
  assert.equal(((await runtime.ask({ vivarcdi: 'waves', call: 'nope' })) as { error: string }).error, 'unknown-call');
  assert.equal(await runtime.ask({ vivarcdi: 'other', call: 'list' }), 'ignored');
  assert.equal(await runtime.ask('text'), 'ignored');
});

test('pushes the current wave to every open page when the service changes', async () => {
  const service = new FakeService();
  const { runtime } = setUp(service);
  const first = new FakePort(BRIDGE_PORT_NAME);
  const second = new FakePort(BRIDGE_PORT_NAME);
  const stranger = new FakePort('other');
  [first, second, stranger].forEach((port) => runtime.connects.forEach((connect) => connect(port)));
  await runtime.ask({ vivarcdi: 'waves', call: 'list' });
  service.listeners.forEach((listener) => listener('swell'));
  assert.deepEqual(first.sent, [{ vivarcdi: 'waves-changed', current: 'swell' }]);
  assert.deepEqual(second.sent, first.sent);
  assert.deepEqual(stranger.sent, []);
  second.disconnects.forEach((disconnect) => disconnect());
  service.listeners.forEach((listener) => listener(null));
  assert.equal(first.sent.length, 2);
  assert.equal(second.sent.length, 1);
});

test('follows the service once and stops following on stop', async () => {
  const service = new FakeService();
  const { runtime, bridge } = setUp(service);
  await runtime.ask({ vivarcdi: 'waves', call: 'list' });
  await runtime.ask({ vivarcdi: 'waves', call: 'current' });
  assert.equal(service.listeners.length, 1);
  bridge.stop();
  assert.equal(service.listeners.length, 0);
});

test('shares one listener with other channels and removes it on detach', async () => {
  const { runtime, listener } = setUp(new FakeService());
  listener.register('window-prefs', () => Promise.resolve('pref'));
  assert.deepEqual(await runtime.ask({ vivarcdi: 'window-prefs', call: 'get' }), { ok: true, value: 'pref' });
  assert.equal(runtime.messages.length, 1);
  listener.detach();
  assert.equal(runtime.messages.length, 0);
  assert.equal(runtime.connects.length, 0);
});
