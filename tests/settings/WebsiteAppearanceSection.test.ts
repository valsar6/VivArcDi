import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DomDocument, DomNode, asElement } from '../core/dom.js';
import { Logger } from '../../src/core/support/Logger.js';
import { SilentSink } from '../loader/fakes.js';
import type { WindowPrefsApi } from '../../src/modules/settingspage/bridge/WindowPrefsProtocol.js';
import {
  PRIVATE_REASON,
  UNAVAILABLE_REASON,
  WebsiteAppearanceSection,
} from '../../src/settings/sections/WebsiteAppearanceSection.js';
import type { SettingsServices } from '../../src/settings/SettingsServices.js';
import { CARD_ATTRIBUTE, CHECK_ATTRIBUTE } from '../../src/settings/widgets/CardGroup.js';
import { WEBSITE_APPEARANCE_PREF } from '../../src/modules/settingspage/bridge/WebsiteAppearancePref.js';

class FakePrefs implements WindowPrefsApi {
  public reads: string[] = [];
  public writes: Array<[string, unknown]> = [];
  public readFailure: Error | null = null;
  public writeFailure: Error | null = null;

  constructor(public value: unknown) {}

  public get = (key: string): Promise<unknown> => {
    this.reads.push(key);
    return this.readFailure === null ? Promise.resolve(this.value) : Promise.reject(this.readFailure);
  };

  public set = (key: string, value: unknown): Promise<void> => {
    this.writes.push([key, value]);
    return this.writeFailure === null ? Promise.resolve() : Promise.reject(this.writeFailure);
  };
}

const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const cards = (host: DomNode): DomNode[] => host.descendants().filter((node) => node.hasAttribute(CARD_ATTRIBUTE));
const card = (host: DomNode, id: string): DomNode => cards(host).find((node) => node.getAttribute(CARD_ATTRIBUTE) === id) as DomNode;
const marked = (host: DomNode): string[] =>
  cards(host).filter((node) => node.descendants().some((part) => part.hasAttribute(CHECK_ATTRIBUTE))).map((node) => node.getAttribute(CARD_ATTRIBUTE) ?? '');
const disabled = (host: DomNode): boolean[] => cards(host).map((node) => node.hasAttribute('disabled'));
const texts = (host: DomNode): string[] => host.descendants().map((node) => node.textContent);

async function drawn(prefs: WindowPrefsApi | null, priv = false): Promise<{ host: DomNode; document: DomDocument; sink: SilentSink }> {
  const document = new DomDocument();
  const host = new DomNode('div', document);
  const sink = new SilentSink();
  const services = { logger: new Logger('test', sink), priv } as unknown as SettingsServices;
  new WebsiteAppearanceSection(prefs).render(asElement(host), services);
  await settle();
  return { host, document, sink };
}

test('marks the website appearance in effect', async () => {
  for (const [value, id] of [[1, 'light'], [2, 'dark'], [0, 'auto']] as const) {
    const prefs = new FakePrefs(value);
    const { host } = await drawn(prefs);
    assert.deepEqual(cards(host).map((node) => node.getAttribute(CARD_ATTRIBUTE)), ['light', 'dark', 'auto']);
    assert.deepEqual(prefs.reads, [WEBSITE_APPEARANCE_PREF]);
    assert.deepEqual(marked(host), [id]);
    assert.deepEqual(disabled(host), [false, false, false]);
    assert.deepEqual(prefs.writes, []);
  }
});

test('writes the chosen website appearance and moves the mark', async () => {
  const prefs = new FakePrefs(0);
  const { host } = await drawn(prefs);
  card(host, 'dark').click();
  await settle();
  assert.deepEqual(prefs.writes, [[WEBSITE_APPEARANCE_PREF, 2]]);
  assert.deepEqual(marked(host), ['dark']);
});

test('keeps the mark and says why when the website appearance cannot be saved', async () => {
  const prefs = new FakePrefs(1);
  prefs.writeFailure = new Error('the window is gone');
  const { host } = await drawn(prefs);
  card(host, 'dark').click();
  await settle();
  assert.deepEqual(marked(host), ['light']);
  assert.ok(texts(host).includes('the window is gone'));
});

test('reads the website appearance again when the page is shown', async () => {
  const prefs = new FakePrefs(1);
  const { host, document } = await drawn(prefs);
  prefs.value = 2;
  document.emit('visibilitychange', {});
  await settle();
  assert.deepEqual(marked(host), ['dark']);
});

test('disables the website appearance when preferences cannot be set', async () => {
  const privately = await drawn(new FakePrefs(2), true);
  assert.deepEqual(disabled(privately.host), [true, true, true]);
  assert.deepEqual(marked(privately.host), ['dark']);
  assert.ok(texts(privately.host).includes(PRIVATE_REASON));

  const failing = new FakePrefs(0);
  failing.readFailure = new Error('refused');
  const failed = await drawn(failing);
  assert.equal(failed.sink.lines.filter(([level]) => level === 'warn').length, 1);

  for (const { host } of [failed, await drawn(new FakePrefs(undefined)), await drawn(null)]) {
    assert.deepEqual(disabled(host), [true, true, true]);
    assert.deepEqual(marked(host), []);
    assert.ok(texts(host).includes(UNAVAILABLE_REASON));
  }
});
