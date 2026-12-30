import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pageTabs } from '../../scripts/live/cdp/PageTabs.js';
import type { CdpConnection } from '../../scripts/live/cdp/CdpConnection.js';
import { Driver } from '../../scripts/live/Driver.js';
import { fakeCdp } from './fakes.js';
import type { FakeSocket } from './fakes.js';

const SETTINGS = '/vivarcdi/settings/settings.html';

const keyEvents = (socket: FakeSocket): Array<Record<string, unknown>> =>
  socket.sent.filter(({ method }) => method === 'Input.dispatchKeyEvent').map(({ params }) => params);

test('press sends the code Comma for a comma', async () => {
  const { cdp, socket } = fakeCdp();

  await new Driver(cdp, {}).press(',', ['Meta', 'Alt']);

  const fields = ({ type, key, code, modifiers, windowsVirtualKeyCode, nativeVirtualKeyCode, text, unmodifiedText }: Record<string, unknown>): unknown[] =>
    [type, key, code, modifiers, windowsVirtualKeyCode, nativeVirtualKeyCode, text, unmodifiedText];
  assert.deepEqual(keyEvents(socket).map(fields), [
    ['keyDown', ',', 'Comma', 5, 188, 188, ',', ','],
    ['keyUp', ',', 'Comma', 5, 188, 188, undefined, undefined],
  ]);
});

test('press sends the virtual key code and the text a real key has', async () => {
  const { cdp, socket } = fakeCdp();
  const driver = new Driver(cdp, {});

  await driver.press('Enter');
  await driver.press(' ');
  await driver.press('Escape');
  await driver.press('k', ['Meta', 'Shift']);
  await driver.press('1');

  const down = keyEvents(socket)
    .filter(({ type }) => type !== 'keyUp')
    .map(({ type, key, code, modifiers, windowsVirtualKeyCode, nativeVirtualKeyCode, text }) =>
      [type, key, code, modifiers, windowsVirtualKeyCode, nativeVirtualKeyCode, text]);
  assert.deepEqual(down, [
    ['keyDown', 'Enter', 'Enter', 0, 13, 13, '\r'],
    ['keyDown', ' ', 'Space', 0, 32, 32, ' '],
    ['rawKeyDown', 'Escape', 'Escape', 0, 27, 27, undefined],
    ['keyDown', 'k', 'KeyK', 12, 75, 75, 'k'],
    ['keyDown', '1', 'Digit1', 0, 49, 49, '1'],
  ]);
});

test('press refuses a named key it has no definition for', async () => {
  await assert.rejects(new Driver(fakeCdp().cdp, {}).press('F5'), /F5/);
});

test('press sends the code of other punctuation and keeps letters as KeyX', async () => {
  const { cdp, socket } = fakeCdp();
  const driver = new Driver(cdp, {});

  for (const key of ['.', ';', '/', '[', ']', 't', 'Enter']) {
    await driver.press(key);
  }

  const codes = keyEvents(socket).filter(({ type }) => type === 'keyDown').map(({ code }) => code);
  assert.deepEqual(codes, ['Period', 'Semicolon', 'Slash', 'BracketLeft', 'BracketRight', 'KeyT', 'Enter']);
});

test('waitFor evaluates again until the expression is truthy', async () => {
  let evaluations = 0;
  const { cdp, socket } = fakeCdp((method) => {
    if (method !== 'Runtime.evaluate') {
      return {};
    }
    evaluations += 1;
    return { result: { value: evaluations > 1 } };
  });

  await new Driver(cdp, {}).waitFor('document.readyState === "complete"', 1_000);

  assert.equal(socket.sent.filter(({ method }) => method === 'Runtime.evaluate').length, 2);
});

test('waitFor takes a screenshot when it times out, once, and keeps the first', async () => {
  let shots = 0;
  const { cdp } = fakeCdp((method) => {
    if (method === 'Runtime.evaluate') {
      return { result: { value: false } };
    }
    if (method === 'Page.captureScreenshot') {
      shots += 1;
      return { data: Buffer.from(`shot ${shots}`).toString('base64') };
    }
    return {};
  });
  const driver = new Driver(cdp, {});

  await assert.rejects(driver.waitFor('false', 40), /Timed out waiting for false/);
  assert.equal(shots, 1);
  assert.equal(driver.failureShot.take()?.toString(), 'shot 1');
  assert.equal(driver.failureShot.take(), null);

  await assert.rejects(driver.waitFor('false', 40), /Timed out waiting for false/);
  await assert.rejects(driver.waitFor('false', 40), /Timed out waiting for false/);
  assert.equal(shots, 2);
  assert.equal(driver.failureShot.take()?.toString(), 'shot 2');
  assert.equal(driver.failureShot.take(), null);
});

test('evaluate takes a screenshot when it fails, before the caller cleans up', async () => {
  let shots = 0;
  const { cdp } = fakeCdp((method) => {
    if (method === 'Runtime.evaluate') {
      return { exceptionDetails: { exception: { description: 'Error: the layout did not settle' } } };
    }
    if (method === 'Page.captureScreenshot') {
      shots += 1;
      return { data: Buffer.from(`shot ${shots}`).toString('base64') };
    }
    return {};
  });
  const driver = new Driver(cdp, {});

  await assert.rejects(driver.evaluate('boom'), /the layout did not settle/);
  assert.equal(shots, 1);
  assert.equal(driver.failureShot.take()?.toString(), 'shot 1');
});

test('waitFor sends an expression that awaits a promise before it is tested', async () => {
  const sent: string[] = [];
  const { cdp } = fakeCdp((method, params) => {
    if (method === 'Runtime.evaluate') {
      sent.push(String(params['expression']));
      assert.equal(params['awaitPromise'], true);
    }
    return { result: { value: true } };
  });

  await new Driver(cdp, {}).waitFor('chrome.tabs.get(7).then((tab) => tab.discarded)');

  assert.deepEqual(sent, ['chrome.tabs.get(7).then((tab) => tab.discarded)']);
});

test('evaluateInTab runs the expression in the tab and not in the window', async () => {
  const window = fakeCdp();
  const tab = fakeCdp((method) => (method === 'Runtime.evaluate' ? { result: { value: 7 } } : {}));
  const driver = new Driver(window.cdp, {}, { connect: async (): Promise<CdpConnection> => tab.cdp });

  const value = await driver.evaluateInTab<number>(SETTINGS, '3 + 4');

  assert.equal(value, 7);
  assert.deepEqual(tab.socket.sent.map(({ method, params }) => [method, params['expression']]), [['Runtime.evaluate', '3 + 4']]);
  assert.deepEqual(window.socket.sent, []);
  assert.equal(tab.socket.closed, true);
});

test('evaluateInTab throws what the page throws and says when there is no tab', async () => {
  const thrower = fakeCdp(() => ({ exceptionDetails: { exception: { description: 'Error: boom' } } }));
  const driver = new Driver(fakeCdp().cdp, {}, { connect: async (): Promise<CdpConnection> => thrower.cdp });
  await assert.rejects(driver.evaluateInTab(SETTINGS, 'x'), /boom/);
  assert.equal(thrower.socket.closed, true);

  const lonely = new Driver(fakeCdp().cdp, {}, { connect: async (suffix): Promise<CdpConnection> => Promise.reject(new Error(`No tab ends in ${suffix}`)) });
  await assert.rejects(lonely.evaluateInTab(SETTINGS, 'x'), /No tab ends in \/vivarcdi\/settings\/settings.html/);
  await assert.rejects(new Driver(fakeCdp().cdp, {}).evaluateInTab(SETTINGS, 'x'), /No tab targets/);
});

test('pressInTab sends the key to the tab and not to the window', async () => {
  const window = fakeCdp();
  const tab = fakeCdp();
  const suffixes: string[] = [];
  const driver = new Driver(window.cdp, {}, {
    connect: async (suffix): Promise<CdpConnection> => {
      suffixes.push(suffix);
      return tab.cdp;
    },
  });

  await driver.pressInTab(SETTINGS, ',', ['Control', 'Alt']);

  assert.deepEqual(suffixes, [SETTINGS]);
  assert.deepEqual(keyEvents(tab.socket).map(({ type, code, modifiers, text }) => [type, code, modifiers, text]), [
    ['keyDown', 'Comma', 3, ','],
    ['keyUp', 'Comma', 3, undefined],
  ]);
  assert.deepEqual(window.socket.sent, []);
  assert.equal(tab.socket.closed, true);
});

test('clickInTab presses the centre of the element inside the tab', async () => {
  const tab = fakeCdp((method) => (method === 'Runtime.evaluate' ? { result: { value: { x: 10, y: 20 } } } : {}));
  const driver = new Driver(fakeCdp().cdp, {}, { connect: async (): Promise<CdpConnection> => tab.cdp });

  await driver.clickInTab(SETTINGS, '.card');

  const mouse = tab.socket.sent.filter(({ method }) => method === 'Input.dispatchMouseEvent').map(({ params }) => [params['type'], params['x'], params['y']]);
  assert.deepEqual(mouse, [['mouseMoved', 10, 20], ['mousePressed', 10, 20], ['mouseReleased', 10, 20]]);
  assert.equal(tab.socket.closed, true);
});

test('hover moves the mouse onto the centre of the element and presses nothing', async () => {
  const fake = fakeCdp((method) => (method === 'Runtime.evaluate' ? { result: { value: { x: 10, y: 20 } } } : {}));
  const driver = new Driver(fake.cdp, {});

  await driver.hover('.bar');

  const mouse = fake.socket.sent.filter(({ method }) => method === 'Input.dispatchMouseEvent').map(({ params }) => [params['type'], params['x'], params['y']]);
  assert.deepEqual(mouse, [['mouseMoved', 10, 20]]);
});

test('rightClick presses the right button at the centre of the element', async () => {
  const { cdp, socket } = fakeCdp((method) => (method === 'Runtime.evaluate' ? clickFrame(STILL, STILL) : {}));

  await new Driver(cdp, {}).rightClick('.button');

  assert.deepEqual(
    mouseEvents(socket).map(({ type, button }) => [type, button]),
    [['mouseMoved', 'left'], ['mousePressed', 'right'], ['mouseReleased', 'right']],
  );
});

test('clickAt presses the point it is given', async () => {
  const fake = fakeCdp();
  const driver = new Driver(fake.cdp, {});

  await driver.clickAt({ x: 12, y: 34 });

  const mouse = fake.socket.sent.filter(({ method }) => method === 'Input.dispatchMouseEvent').map(({ params }) => [params['type'], params['x'], params['y']]);
  assert.deepEqual(mouse, [['mouseMoved', 12, 34], ['mousePressed', 12, 34], ['mouseReleased', 12, 34]]);
});

const mouseEvents = (socket: FakeSocket): Array<Record<string, unknown>> =>
  socket.sent.filter(({ method }) => method === 'Input.dispatchMouseEvent').map(({ params }) => params);

test('dragToPoint holds the button through every move and ends at the exact point', async () => {
  const { cdp, socket } = fakeCdp((method) => (method === 'Runtime.evaluate' ? { result: { value: { x: 10, y: 20 } } } : {}));

  await new Driver(cdp, {}).dragToPoint('.row', { x: 113, y: 77 });

  const events = mouseEvents(socket);
  assert.deepEqual(events.map(({ type }) => type), ['mousePressed', ...Array<string>(8).fill('mouseMoved'), 'mouseReleased']);
  assert.deepEqual(events.slice(0, -1).map(({ buttons }) => buttons), Array<number>(9).fill(1));
  assert.equal(events.at(-1)?.['buttons'], 0);
  assert.deepEqual([events[0]?.['x'], events[0]?.['y']], [10, 20]);
  assert.deepEqual([events.at(-2)?.['x'], events.at(-2)?.['y']], [113, 77]);
  assert.deepEqual([events.at(-1)?.['x'], events.at(-1)?.['y']], [113, 77]);
});

test('dragToPoint runs the wait after the last move and before the release', async () => {
  const { cdp, socket } = fakeCdp((method) => (method === 'Runtime.evaluate' ? { result: { value: { x: 10, y: 20 } } } : {}));
  let seen: string[] = [];

  await new Driver(cdp, {}).dragToPoint('.row', { x: 50, y: 60 }, async () => {
    seen = mouseEvents(socket).map(({ type }) => String(type));
  });

  assert.equal(seen.length, 9);
  assert.equal(seen.at(-1), 'mouseMoved');
  assert.equal(mouseEvents(socket).at(-1)?.['type'], 'mouseReleased');
});

test('dragToPoint releases the button when the wait fails and rethrows the failure', async () => {
  const { cdp, socket } = fakeCdp((method) => (method === 'Runtime.evaluate' ? { result: { value: { x: 10, y: 20 } } } : {}));

  await assert.rejects(
    new Driver(cdp, {}).dragToPoint('.row', { x: 50, y: 60 }, () => Promise.reject(new Error('no area'))),
    /no area/,
  );

  assert.equal(mouseEvents(socket).at(-1)?.['type'], 'mouseReleased');
});

test('drag holds the button through every move too', async () => {
  const { cdp, socket } = fakeCdp((method) => (method === 'Runtime.evaluate' ? { result: { value: { x: 10, y: 20 } } } : {}));

  await new Driver(cdp, {}).drag('.from', '.to');

  assert.deepEqual(mouseEvents(socket).slice(0, -1).map(({ buttons }) => buttons), Array<number>(9).fill(1));
});

interface ClickRead {
  box: string | null;
  point: { x: number; y: number } | null;
  hit: string | null;
  inside: boolean;
}

const clickFrame = (first: ClickRead, second: ClickRead): { result: { value: { first: ClickRead; second: ClickRead } } } => ({
  result: { value: { first, second } },
});

const STILL: ClickRead = { box: '1,0,10,10', point: { x: 6, y: 5 }, hit: 'button', inside: true };

test('click waits for the same rect on two reads one frame apart', async () => {
  const frames = [
    clickFrame({ ...STILL, box: '0,0,10,10', point: { x: 5, y: 5 } }, STILL),
    clickFrame(STILL, STILL),
  ];
  let calls = 0;
  const { cdp, socket } = fakeCdp((method) => (method === 'Runtime.evaluate' ? (frames[Math.min(calls++, frames.length - 1)] ?? {}) : {}));

  await new Driver(cdp, {}).click('.button');

  const mouse = socket.sent.filter(({ method }) => method === 'Input.dispatchMouseEvent').map(({ params }) => [params['type'], params['x'], params['y']]);
  assert.deepEqual(mouse, [['mouseMoved', 6, 5], ['mousePressed', 6, 5], ['mouseReleased', 6, 5]]);
  const expressions = socket.sent.filter(({ method }) => method === 'Runtime.evaluate').map(({ params }) => String(params['expression']));
  assert.equal(expressions.length, 2);
  assert.match(expressions[0] ?? '', /requestAnimationFrame/);
});

test('click says what is at the centre of the window when nothing matches', async () => {
  const missing: ClickRead = { box: null, point: null, hit: 'div#browser', inside: false };
  const { cdp, socket } = fakeCdp((method) => (method === 'Runtime.evaluate' ? clickFrame(missing, missing) : {}));

  await assert.rejects(
    new Driver(cdp, {}).click('.missing'),
    (error: unknown): boolean => error instanceof Error && error.message.includes('Nothing matches .missing') && error.message.includes('div#browser'),
  );
  assert.equal(socket.methods().filter((method) => method === 'Input.dispatchMouseEvent').length, 0);
});

test('click names the element that covers the point', async () => {
  const covered: ClickRead = { box: '10,10,20,20', point: { x: 20, y: 20 }, hit: 'div.overlay', inside: false };
  const { cdp, socket } = fakeCdp((method) => (method === 'Runtime.evaluate' ? clickFrame(covered, covered) : {}));

  await assert.rejects(
    new Driver(cdp, {}).click('.button'),
    (error: unknown): boolean => error instanceof Error && error.message.includes('covered by div.overlay'),
  );
  assert.equal(socket.methods().filter((method) => method === 'Input.dispatchMouseEvent').length, 0);
});

test('the tab lookup picks the page that ends in the address and says what it saw otherwise', async () => {
  const targets = [
    { type: 'page', url: 'chrome-extension://id/window.html', webSocketDebuggerUrl: 'ws://window' },
    { type: 'page', url: `chrome-extension://id${SETTINGS}`, webSocketDebuggerUrl: 'ws://settings' },
  ];
  const opened: string[] = [];
  const open = async (url: string): Promise<CdpConnection> => {
    opened.push(url);
    return fakeCdp().cdp;
  };

  await pageTabs('http://127.0.0.1:1', async (): Promise<typeof targets> => targets, open).connect(SETTINGS);

  assert.deepEqual(opened, ['ws://settings']);

  const atSection = targets.map((target) => ({ ...target, url: `${target.url}#features` }));
  await pageTabs('http://127.0.0.1:1', async (): Promise<typeof targets> => atSection, open).connect(SETTINGS);

  assert.deepEqual(opened, ['ws://settings', 'ws://settings'], 'the section in the address does not hide the page');
  await assert.rejects(pageTabs('http://127.0.0.1:1', async (): Promise<typeof targets> => targets.slice(0, 1), open).connect(SETTINGS), /window.html/);
});
