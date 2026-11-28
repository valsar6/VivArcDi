import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FakeTabs } from '../../modules/favorites/fakes.js';
import type { FakeTab } from '../../modules/favorites/fakes.js';
import { loadSource } from '../../modules/addressactions/fakes.js';
import { asDocument, CopyDocument, FakeClipboard } from '../../modules/copyurl/fakes.js';

interface CopierSource {
  UrlCopier: {
    for(tabs: FakeTabs, document: Document, clipboard: FakeClipboard | undefined): { copyActive(): Promise<string> };
  };
}

const loadCopier = async (): Promise<CopierSource['UrlCopier']> => (await loadSource<CopierSource>('shared/clipboard/UrlCopier')).UrlCopier;

const inCurrentWindow = (id: number, active: boolean, url: string): FakeTab => {
  const tab = { id, active, currentWindow: true, url };
  return tab;
};

const activeTabs = (): FakeTabs =>
  new FakeTabs([inCurrentWindow(1, false, 'https://other.example/'), inCurrentWindow(2, true, 'https://active.example/page?q=1')]);

test('copy writes the address of the active tab to the clipboard', async () => {
  const UrlCopier = await loadCopier();
  const tabs = activeTabs();
  const clipboard = new FakeClipboard();
  const document = new CopyDocument({}, clipboard);
  const url = await UrlCopier.for(tabs, asDocument(document), clipboard).copyActive();
  assert.equal(url, 'https://active.example/page?q=1');
  assert.deepEqual(clipboard.written, ['https://active.example/page?q=1']);
  assert.deepEqual(tabs.calls, [['query', { active: true, currentWindow: true }]]);
  assert.deepEqual(document.copiedFromField, []);
});

test('copy falls back to a hidden field when the clipboard refuses', async () => {
  const UrlCopier = await loadCopier();
  const clipboard = new FakeClipboard();
  clipboard.refuse = true;
  const document = new CopyDocument({}, clipboard);
  await UrlCopier.for(activeTabs(), asDocument(document), clipboard).copyActive();
  assert.deepEqual(document.copiedFromField, ['https://active.example/page?q=1']);
  assert.deepEqual(document.body.children, []);
  assert.equal(document.activeElement.focused, 1);
});

test('copy falls back to a hidden field when the clipboard is missing', async () => {
  const UrlCopier = await loadCopier();
  const document = new CopyDocument({}, undefined);
  await UrlCopier.for(activeTabs(), asDocument(document), undefined).copyActive();
  assert.deepEqual(document.copiedFromField, ['https://active.example/page?q=1']);
});

test('copy fails when every way to copy is refused', async () => {
  const UrlCopier = await loadCopier();
  const clipboard = new FakeClipboard();
  clipboard.refuse = true;
  const document = new CopyDocument({}, clipboard);
  document.commandWorks = false;
  await assert.rejects(UrlCopier.for(activeTabs(), asDocument(document), clipboard).copyActive(), AggregateError);
  assert.deepEqual(document.body.children, []);
});

test('copy fails when the active tab has no address', async () => {
  const UrlCopier = await loadCopier();
  const clipboard = new FakeClipboard();
  const tabs = new FakeTabs([inCurrentWindow(3, true, '')]);
  await assert.rejects(UrlCopier.for(tabs, asDocument(new CopyDocument({}, clipboard)), clipboard).copyActive(), /no address/);
  assert.deepEqual(clipboard.written, []);
});
