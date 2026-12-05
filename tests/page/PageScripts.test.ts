import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

interface PageScript {
  install(argument: never): void;
  uninstall(): void;
}

interface Registered {
  type: string;
  listener: (event: unknown) => void;
  capture: boolean;
}

interface Case {
  name: string;
  event: string;
  argument: (token: string) => unknown;
}

const TRIGGERS = { shiftClick: true, pinnedCrossSite: true, anyCrossSite: false, pinnedNewTab: true, anyNewTab: false };
const KEYED = (token: string): unknown => ({ token, tabId: 1 });

const CASES: Case[] = [
  { name: 'peek-links', event: 'click', argument: (token) => ({ triggers: TRIGGERS, pinned: false, tabId: 1, token }) },
  { name: 'little-arc-links', event: 'click', argument: (token) => ({ token, tabId: 1 }) },
  { name: 'peek-keys', event: 'keydown', argument: (token) => token },
  { name: 'pinned-keys', event: 'keydown', argument: KEYED },
  { name: 'copy-keys', event: 'keydown', argument: KEYED },
  { name: 'archive-keys', event: 'keydown', argument: (token) => token },
  { name: 'settings-keys', event: 'keydown', argument: (token) => ({ token, shortcut: 'Mod+Alt+,' }) },
  { name: 'call-pip', event: 'keydown', argument: (token) => ({ token, tabId: 1, letter: 'p', maxTiles: 9, selectors: { inCall: '.in-call', tile: '.tile', avatar: '.avatar', microphone: '.mic', camera: '.cam' } }) },
];

const KEYS = ['vivarcdi.peek.links', 'vivarcdi.little-arc.links', 'vivarcdi.peek.keys', 'vivarcdi.pinned.keys', 'vivarcdi.copy.keys', 'vivarcdi.archive.keys', 'vivarcdi.settings.keys', 'vivarcdi.call.pip'];
const SCRIPT_FOLDER = fileURLToPath(new URL('../../src/page/', import.meta.url));

let live: Registered[] = [];
let sent: unknown[] = [];
let saved: Array<[string, PropertyDescriptor | undefined]> = [];

function load(name: string): Promise<PageScript> {
  return import(`../../src/page/${name}.js`) as Promise<PageScript>;
}

beforeEach(() => {
  live = [];
  sent = [];
  const scope = globalThis as object;
  saved = ['addEventListener', 'removeEventListener', 'chrome', 'document'].map((name) => [name, Object.getOwnPropertyDescriptor(scope, name)]);
  Reflect.defineProperty(scope, 'addEventListener', {
    configurable: true,
    value: (type: string, listener: (event: unknown) => void, capture: boolean): void => {
      live.push({ type, listener, capture });
    },
  });
  Reflect.defineProperty(scope, 'removeEventListener', {
    configurable: true,
    value: (type: string, listener: (event: unknown) => void, capture: boolean): void => {
      live = live.filter((entry) => entry.type !== type || entry.listener !== listener || entry.capture !== capture);
    },
  });
  Reflect.defineProperty(scope, 'document', {
    configurable: true,
    value: {
      hidden: false,
      pictureInPictureEnabled: true,
      pictureInPictureElement: null,
      querySelector: (): null => null,
      querySelectorAll: (): never[] => [],
      addEventListener: (): void => undefined,
      removeEventListener: (): void => undefined,
    },
  });
  Reflect.defineProperty(scope, 'chrome', {
    configurable: true,
    value: { runtime: { sendMessage: (message: unknown): void => void sent.push(message) } },
  });
});

afterEach(() => {
  const scope = globalThis as object;
  for (const [name, descriptor] of saved) {
    Reflect.deleteProperty(scope, name);
    if (descriptor !== undefined) {
      Reflect.defineProperty(scope, name, descriptor);
    }
  }
  for (const key of KEYS) {
    Reflect.deleteProperty(scope, Symbol.for(key));
  }
});

test('every page script exports install and uninstall', async () => {
  const names = readdirSync(SCRIPT_FOLDER)
    .filter((file) => file.endsWith('.ts'))
    .map((file) => file.slice(0, -'.ts'.length));
  assert.deepEqual([...names].sort(), CASES.map((entry) => entry.name).sort());
  for (const name of names) {
    const script = await load(name);
    assert.equal(typeof script.install, 'function', name);
    assert.equal(typeof script.uninstall, 'function', name);
  }
});

test('a second install replaces the first', async () => {
  for (const entry of CASES) {
    const script = await load(entry.name);
    script.install(entry.argument('old') as never);
    script.install(entry.argument('new') as never);
    assert.equal(live.length, 1, entry.name);
    assert.equal(live[0]?.type, entry.event, entry.name);
    assert.equal(live[0]?.capture, true, entry.name);
    script.uninstall();
  }
});

test('uninstall leaves the page as before', async () => {
  for (const entry of CASES) {
    const script = await load(entry.name);
    script.install(entry.argument('t') as never);
    script.uninstall();
    assert.equal(live.length, 0, entry.name);
    assert.equal(Reflect.get(globalThis, Symbol.for(KEYS[CASES.indexOf(entry)] ?? '')), undefined, entry.name);
  }
});

test('uninstall without install does nothing', async () => {
  for (const entry of CASES) {
    const script = await load(entry.name);
    script.uninstall();
    script.uninstall();
    assert.equal(live.length, 0, entry.name);
  }
});

test('peek keys use the newest token', async () => {
  const script = await load('peek-keys');
  script.install('old' as never);
  script.install('new' as never);
  assert.equal(live.length, 1);
  const calls: string[] = [];
  const event = {
    key: 'Escape',
    metaKey: false,
    ctrlKey: false,
    preventDefault: (): void => void calls.push('prevent'),
    stopImmediatePropagation: (): void => void calls.push('stop'),
  };
  live[0]?.listener(event);
  assert.deepEqual(calls, ['prevent', 'stop']);
  assert.equal(sent.length, 1);
  assert.equal((sent[0] as { token: string }).token, 'new');
});

test('archive keys send open for Cmd/Ctrl+Shift+A and clear for Cmd/Ctrl+Shift+K', async () => {
  const script = await load('archive-keys');
  script.install('t' as never);
  const press = (key: string, modifiers: Record<string, boolean>): void =>
    live[0]?.listener({ key, metaKey: false, ctrlKey: false, shiftKey: true, altKey: false, defaultPrevented: false, preventDefault: (): void => undefined, stopImmediatePropagation: (): void => undefined, ...modifiers });
  press('A', { metaKey: true });
  press('K', { ctrlKey: true });
  press('j', { metaKey: true });
  assert.deepEqual(
    sent.map((message) => (message as { action: string }).action),
    ['open', 'clear'],
  );
  script.uninstall();
});

test('forwards only the configured settings shortcut', async () => {
  const script = await load('settings-keys');
  const press = (changes: Record<string, unknown>): string[] => {
    const calls: string[] = [];
    live[0]?.listener({
      key: '\u2264',
      code: 'Comma',
      metaKey: true,
      ctrlKey: false,
      altKey: true,
      shiftKey: false,
      defaultPrevented: false,
      isTrusted: true,
      preventDefault: (): void => void calls.push('prevent'),
      stopImmediatePropagation: (): void => void calls.push('stop'),
      ...changes,
    });
    return calls;
  };
  const left = (changes: Record<string, unknown>): void => {
    assert.deepEqual(press(changes), [], JSON.stringify(changes));
  };

  script.install({ token: 't', shortcut: 'Mod+Alt+,' } as never);
  left({ metaKey: false });
  left({ altKey: false });
  left({ shiftKey: true });
  left({ code: 'Period' });
  left({ defaultPrevented: true });
  left({ isTrusted: false });
  assert.deepEqual(sent, []);
  assert.deepEqual(press({}), ['prevent', 'stop']);
  assert.deepEqual(press({ metaKey: false, ctrlKey: true }), ['prevent', 'stop']);
  assert.deepEqual(sent, [{ type: 'vivarcdi-settings-key', token: 't' }, { type: 'vivarcdi-settings-key', token: 't' }]);

  sent = [];
  script.install({ token: 'u', shortcut: 'Alt+Shift+s' } as never);
  left({});
  assert.deepEqual(press({ code: 'KeyS', metaKey: false, shiftKey: true }), ['prevent', 'stop']);
  assert.deepEqual(sent, [{ type: 'vivarcdi-settings-key', token: 'u' }]);

  script.install({ token: 'v', shortcut: 'nonsense+' } as never);
  assert.equal(live.length, 0);
  script.uninstall();
});
