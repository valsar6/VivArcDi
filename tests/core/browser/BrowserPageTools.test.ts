import { test } from 'node:test';
import assert from 'node:assert/strict';

import { BrowserPageTools } from '../../../src/core/browser/BrowserPageTools.js';
import type { PageChromeHost, VivaldiPageHost } from '../../../src/core/browser/BrowserPageTools.js';

type Listener = (...args: unknown[]) => void;

class FakeEvent {
  readonly listeners = new Set<Listener>();

  addListener = (listener: Listener): void => void this.listeners.add(listener);

  removeListener = (listener: Listener): void => void this.listeners.delete(listener);

  emit(...args: unknown[]): void {
    this.listeners.forEach((listener) => listener(...args));
  }
}

interface Setup {
  tools: BrowserPageTools;
  calls: unknown[][];
  translated: FakeEvent;
  changed: FakeEvent;
}

function setUp({ lastError, language = 'fr' }: { lastError?: string; language?: string | undefined } = {}): Setup {
  const calls: unknown[][] = [];
  const translated = new FakeEvent();
  const changed = new FakeEvent();
  const answer = <T>(name: string, args: unknown[], value: T, callback: (result: T) => void): void => {
    calls.push([name, ...args]);
    callback(value);
  };
  const chromeApi: PageChromeHost = {
    runtime: { lastError: lastError === undefined ? undefined : { message: lastError } },
    i18n: { getUILanguage: () => 'it-IT' },
    tabs: { detectLanguage: (tabId, callback) => answer('detectLanguage', [tabId], language, callback) },
  };
  const vivaldiApi: VivaldiPageHost = {
    utilities: {
      generateQRCode: (data, destination, tabId, callback) =>
        answer('generateQRCode', [data, destination, tabId], 'data:image/png;base64,AA==', callback),
    },
    tabsPrivate: {
      translatePage: (tabId, source, target, callback) => answer('translatePage', [tabId, source, target], true, callback),
      revertTranslatePage: (tabId, callback) => answer('revertTranslatePage', [tabId], true, callback),
      onPageTranslated: translated,
      onIsPageTranslatedChanged: changed,
    },
  };
  return { tools: new BrowserPageTools(chromeApi, vivaldiApi), calls, translated, changed };
}

function changesOf(tools: BrowserPageTools): { seen: unknown[][]; remove: () => void } {
  const seen: unknown[][] = [];
  const remove = tools.onTranslationChanged((...change) => void seen.push(change));
  return { seen, remove };
}

test('asks for the qr code of a page as a data url', async () => {
  const { tools, calls } = setUp();
  assert.equal(await tools.qrCode('https://example.com/', 4), 'data:image/png;base64,AA==');
  assert.deepEqual(calls, [['generateQRCode', 'https://example.com/', 'dataurl', 4]]);
});

test('translates a tab and reverts its translation', async () => {
  const { tools, calls } = setUp();
  assert.equal(await tools.translate(4, 'fr', 'it-IT'), true);
  assert.equal(await tools.revertTranslation(4), true);
  assert.deepEqual(calls, [['translatePage', 4, 'fr', 'it-IT'], ['revertTranslatePage', 4]]);
});

test('gives the interface language as the browser returns it', () => {
  assert.equal(setUp().tools.interfaceLanguage(), 'it-IT');
});

test('gives the detected language of a tab', async () => {
  assert.equal(await setUp().tools.sourceLanguage(4), 'fr');
});

test('gives auto when the source language is unknown', async () => {
  for (const language of ['und', '']) {
    assert.equal(await setUp({ language }).tools.sourceLanguage(4), 'auto');
  }
  assert.equal(await setUp({ lastError: 'boom' }).tools.sourceLanguage(4), 'auto');
  assert.equal(await new BrowserPageTools(undefined, undefined).sourceLanguage(4), 'auto');
  const throwing: PageChromeHost = {
    tabs: {
      detectLanguage: () => {
        throw new Error('no such tab');
      },
    },
  };
  assert.equal(await new BrowserPageTools(throwing, undefined).sourceLanguage(4), 'auto');
});

test('rejects the page calls with the last error of the api', async () => {
  const { tools } = setUp({ lastError: 'boom' });
  await assert.rejects(tools.qrCode('https://example.com/', 4), /boom/);
  await assert.rejects(tools.translate(4, 'fr', 'it'), /boom/);
  await assert.rejects(tools.revertTranslation(4), /boom/);
});

test('says what it can do', () => {
  const { tools } = setUp();
  const none = new BrowserPageTools(undefined, undefined);
  assert.deepEqual([tools.canMakeQrCode(), tools.canTranslate()], [true, true]);
  assert.deepEqual([none.canMakeQrCode(), none.canTranslate()], [false, false]);
});

test('rejects the page calls without the api', async () => {
  const none = new BrowserPageTools({}, {});
  await assert.rejects(none.qrCode('https://example.com/', 4), /not available/);
  await assert.rejects(none.translate(4, 'fr', 'it'), /not available/);
  await assert.rejects(none.revertTranslation(4), /not available/);
  assert.throws(() => none.interfaceLanguage(), /not available/);
});

test('counts a translated page without an error as translated', () => {
  const { tools, translated } = setUp();
  const { seen } = changesOf(tools);
  translated.emit(4, 'fr', 'it', 'no_error');
  assert.deepEqual(seen, [[4, true]]);
});

test('does not count a translation event with an error as translated', () => {
  const { tools, translated } = setUp();
  const { seen } = changesOf(tools);
  translated.emit(4, 'fr', 'it', 'network');
  assert.deepEqual(seen, [[4, false, 'network']]);
});

test('counts a page translated from an undetermined language as translated', () => {
  const { tools, translated } = setUp();
  const { seen } = changesOf(tools);
  translated.emit(4, 'und', 'it', 'unknown_language');
  assert.deepEqual(seen, [[4, true]]);
});

test('does not count an unknown language or an undetermined source alone as translated', () => {
  const { tools, translated } = setUp();
  const { seen } = changesOf(tools);
  translated.emit(4, 'fr', 'it', 'unknown_language');
  translated.emit(4, 'und', 'it', 'network');
  assert.deepEqual(seen, [[4, false, 'unknown_language'], [4, false, 'network']]);
});

test('follows the translated state of a tab until the listener is removed', () => {
  const { tools, translated, changed } = setUp();
  const { seen, remove } = changesOf(tools);
  changed.emit(4, true);
  changed.emit(4, false);
  remove();
  changed.emit(4, true);
  translated.emit(4, 'fr', 'it', 'no_error');
  assert.deepEqual(seen, [[4, true], [4, false]]);
  assert.equal(translated.listeners.size + changed.listeners.size, 0);
});

test('listens to nothing where the translation events are missing', () => {
  const { seen, remove } = changesOf(new BrowserPageTools(undefined, undefined));
  remove();
  assert.deepEqual(seen, []);
});
