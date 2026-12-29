import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BridgeHandler } from '../../../src/modules/settingspage/BridgeListener.js';
import { BridgeListener } from '../../../src/modules/settingspage/BridgeListener.js';
import { FocusBridge } from '../../../src/modules/settingspage/FocusBridge.js';
import { FOCUS_CHANNEL, TAKE_FOCUS } from '../../../src/modules/settingspage/bridge/FocusProtocol.js';

function setUp(tagName: string | null): { ask: (call: string) => Promise<unknown>; blurred: () => number } {
  let blurs = 0;
  const activeElement = tagName === null ? null : { tagName, blur: (): number => (blurs += 1) };
  const handlers = new Map<string, BridgeHandler>();
  const listener = new BridgeListener();
  listener.register = (channel, handler): void => void handlers.set(channel, handler);
  new FocusBridge(listener, { activeElement } as unknown as Document).start();
  return { ask: (call) => handlers.get(FOCUS_CHANNEL)?.({ vivarcdi: FOCUS_CHANNEL, call }) ?? Promise.resolve('no channel'), blurred: () => blurs };
}

test('the window takes the focus from a page and from nothing else', async () => {
  for (const [tagName, blurs] of [['WEBVIEW', 1], ['INPUT', 0], ['BODY', 0], [null, 0]] as const) {
    const { ask, blurred } = setUp(tagName);
    assert.equal(await ask(TAKE_FOCUS), undefined);
    assert.equal(blurred(), blurs, String(tagName));
  }
});

test('an unknown focus call is refused', async () => {
  const { ask, blurred } = setUp('WEBVIEW');
  await assert.rejects(ask('give'), /unknown call "give"/);
  assert.equal(blurred(), 0);
});
