import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TabData } from '../../../src/core/tabs/TabData.js';
import { ArchiveButton } from '../../../src/modules/today/ArchiveButton.js';
import { ARCHIVE_CONSOLE_PREFIX, parseArchiveMessage } from '../../../src/modules/today/ArchiveMessage.js';
import { ArchiveRestorer } from '../../../src/modules/today/ArchiveRestorer.js';
import { asDocument } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { immediateFrames } from '../folders/fakes.js';
import { silentLogger } from '../reopen/fakes.js';
import { NOW, TodayDocument, entry } from './fakes.js';

function watched(): { watch: (target: Node, onChange: () => void) => () => void; change: () => void; count: () => number } {
  const listeners = new Set<() => void>();
  return {
    watch: (_target, onChange) => {
      listeners.add(onChange);
      return () => listeners.delete(onChange);
    },
    change: () => listeners.forEach((listener) => listener()),
    count: () => listeners.size,
  };
}

const tabWith = (data: Record<string, unknown>): chrome.tabs.Tab => ({ vivExtData: JSON.stringify(data) }) as unknown as chrome.tabs.Tab;

test('reads the stack of a tab and keeps the stamp next to other own values', () => {
  assert.equal(TabData.stackOf(tabWith({ group: 'abc' })), 'abc');
  assert.equal(TabData.stackOf(tabWith({ group: 4 })), '4');
  assert.equal(TabData.stackOf(tabWith({ group: '' })), null);
  assert.equal(TabData.stackOf(tabWith({ workspaceId: 7 })), null);
  const tab = tabWith({ workspaceId: 7, vivarcdi: { pinnedUrl: 'https://a.example/' } });
  const written = tabWith(JSON.parse(TabData.withOwn(tab, { lastActive: NOW })) as Record<string, unknown>);
  assert.deepEqual(TabData.ownOf(written), { pinnedUrl: 'https://a.example/', lastActive: NOW });
  assert.equal(TabData.of(written), '7');
  assert.deepEqual(TabData.ownOf(tabWith({ vivarcdi: { lastActive: 'soon' } })), {});
});

test('reads archive messages from the runtime and the console', () => {
  const message = { type: 'vivarcdi-archive', token: 't', action: 'open' };
  assert.deepEqual(parseArchiveMessage(message), message);
  assert.deepEqual(parseArchiveMessage(`${ARCHIVE_CONSOLE_PREFIX}${JSON.stringify(message)}`), message);
  assert.deepEqual(parseArchiveMessage({ ...message, action: 'clear' }), { ...message, action: 'clear' });
  assert.equal(parseArchiveMessage({ ...message, action: 'close' }), null);
  assert.equal(parseArchiveMessage(`${ARCHIVE_CONSOLE_PREFIX}{`), null);
  assert.equal(parseArchiveMessage('vivarcdi-pinned:{}'), null);
});

test('restores an entry in its workspace and removes it from the archive', async () => {
  const opened: Array<[string | null, string | null]> = [];
  const removed: unknown[] = [];
  const archived = entry('https://a.example/', 'A', NOW, '7');
  const restorer = new ArchiveRestorer(
    { open: async (url, workspace): Promise<chrome.tabs.Tab> => (opened.push([url, workspace]), { id: 5 } as chrome.tabs.Tab) },
    { remove: (chosen): number => removed.push(chosen) },
    silentLogger(),
  );
  await restorer.restore(archived);
  assert.deepEqual(opened, [['https://a.example/', '7']]);
  assert.deepEqual(removed, [archived]);
  const failing = new ArchiveRestorer({ open: async (): Promise<chrome.tabs.Tab> => Promise.reject(new Error('no')) }, { remove: (chosen): number => removed.push(chosen) }, silentLogger());
  await failing.restore(archived);
  assert.equal(removed.length, 1);
});

test('keeps the archive footer at the end of the tab container', () => {
  const dom = new TodayDocument();
  const watcher = watched();
  const opened: number[] = [];
  const footer = new ArchiveButton(asDocument(dom), '#tabs-container', () => opened.push(1), { root: dom.parent as unknown as Node, watch: watcher.watch, timing: immediateFrames });
  footer.start();
  const element = dom.list.children.at(-1);
  assert.ok(element);
  assert.ok(element.hasAttribute('data-vivarcdi-archive-footer'));
  element.children[0]?.click();
  assert.deepEqual(opened, [1]);
  footer.stop();
  assert.equal(element.parentElement, null);
});

const ARCHIVE_TITLE = 'Archive (Cmd/Ctrl+Shift+A)';

const ARCHIVE_SHAPES: Array<[string, Record<string, string>]> = [
  ['rect', { x: '1.75', y: '6', width: '12.5', height: '2.25', rx: '0.75' }],
  ['path', { d: 'M2.75 8.25V12.5a1.75 1.75 0 0 0 1.75 1.75h7a1.75 1.75 0 0 0 1.75-1.75V8.25' }],
  ['path', { d: 'M6.25 10.75h3.5' }],
  ['path', { d: 'M12.25 1Q12.25 2.75 14 2.75Q12.25 2.75 12.25 4.5Q12.25 2.75 10.5 2.75Q12.25 2.75 12.25 1z' }],
];

function archiveButton(onOpen: () => void = (): void => undefined): { button: DomNode | undefined; footer: ArchiveButton } {
  const dom = new TodayDocument();
  const footer = new ArchiveButton(asDocument(dom), '#tabs-container', onOpen, { root: dom.parent as unknown as Node, watch: watched().watch, timing: immediateFrames });
  footer.start();
  return { button: dom.list.children.at(-1)?.children[0], footer };
}

test('archive button holds an icon and no text', () => {
  const { button, footer } = archiveButton();
  assert.ok(button);
  assert.equal(button.children.length, 1);
  assert.equal(button.children[0]?.tagName, 'SVG');
  assert.equal(button.textContent, '');
  footer.stop();
});

test('archive button keeps its tooltip and gets an accessible name', () => {
  const { button, footer } = archiveButton();
  assert.ok(button);
  assert.equal(button.getAttribute('aria-label'), 'Archive');
  assert.equal(button.getAttribute('title'), ARCHIVE_TITLE);
  assert.equal(button.getAttribute('type'), 'button');
  footer.stop();
});

test('archive icon is a stroke svg colored with currentColor', () => {
  const { button, footer } = archiveButton();
  const icon = button?.children[0];
  assert.ok(icon);
  assert.equal(icon.getAttribute('viewBox'), '0 0 16 16');
  assert.equal(icon.getAttribute('fill'), 'none');
  assert.equal(icon.getAttribute('stroke'), 'currentColor');
  assert.equal(icon.getAttribute('aria-hidden'), 'true');
  assert.equal(icon.getAttribute('focusable'), 'false');
  assert.equal(icon.hasAttribute('width'), false);
  assert.equal(icon.hasAttribute('height'), false);
  footer.stop();
});

test('archive icon button opens the archive on click', () => {
  const opened: number[] = [];
  const { button, footer } = archiveButton(() => opened.push(1));
  assert.ok(button);
  button.click();
  assert.deepEqual(opened, [1]);
  footer.stop();
});

test('archive icon draws the box with the sparkle', () => {
  const { button, footer } = archiveButton();
  const icon = button?.children[0];
  assert.ok(icon);
  assert.equal(icon.getAttribute('stroke-width'), '1.3');
  assert.equal(icon.getAttribute('stroke-linecap'), 'round');
  assert.equal(icon.getAttribute('stroke-linejoin'), 'round');
  assert.deepEqual(icon.children.map((shape) => shape.tagName.toLowerCase()), ARCHIVE_SHAPES.map(([tag]) => tag));
  icon.children.forEach((shape, index) => {
    for (const [name, value] of Object.entries(ARCHIVE_SHAPES[index]?.[1] ?? {})) {
      assert.equal(shape.getAttribute(name), value, `${shape.tagName} ${name}`);
    }
  });
  assert.equal(icon.children.at(-1)?.getAttribute('d')?.match(/Q/g)?.length, 4);
  footer.stop();
});
