import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArcSidebarReader } from '../../../src/settings/arcimport/ArcSidebarReader.js';
import { EXAMPLE, holder, outline, sidebarFile, space, tab, world } from './fakes.js';

const sidebar = ArcSidebarReader.read(EXAMPLE);
const ALL = { favorites: true, spaces: new Set([0, 1]), openTabs: true };
const nothing = (): void => undefined;

test('a second import of the same file adds nothing', async () => {
  const { importing, chrome } = world();
  const first = await importing.run(sidebar, ALL, nothing);
  assert.deepEqual([first.links, first.folders, first.alreadyThere], [9, 3, 1]);
  const before = chrome.created.length;
  const second = await importing.run(sidebar, ALL, nothing);
  assert.deepEqual([second.links, second.folders, second.alreadyThere], [0, 0, 10]);
  assert.equal(chrome.created.length, before);
  assert.equal(importing.undoable, false);
});

test('never changes a bookmark that was already there', async () => {
  const { importing, chrome } = world();
  await importing.run(sidebar, ALL, nothing);
  assert.deepEqual(chrome.calls.filter((call) => /^(update|move|remove|removeTree) /.test(call)), []);
  assert.deepEqual(outline(chrome, 'Favorites'), ['My mail https://mail.example/', 'Calendar https://calendar.example/', 'Music https://music.example/']);
  assert.deepEqual(outline(chrome, 'Home'), [
    'Trips/',
    '  Mine https://mine.example/',
    '  Rome https://rome.example/?day=1',
    '  Hotels/',
    '    Inn https://inn.example/',
    'Page news https://news.example/',
    'Open tabs from Arc/',
    '  Shop https://shop.example/',
    '  Search https://search.example/',
  ]);
});

test('goes on from where a stopped import ended', async () => {
  const { importing, chrome, asked } = world();
  chrome.failing.add('create');
  const stopped = await importing.run(sidebar, ALL, nothing);
  assert.deepEqual([stopped.complete, stopped.links, asked.length], [false, 0, 0]);
  chrome.failing.clear();
  assert.equal((await importing.run(sidebar, ALL, nothing)).links, 9);
});

test('keeps two pages that differ only in the query and pauses between many writes', async () => {
  const ids = Array.from({ length: 120 }, (_, index) => `t${index}`);
  const items = [holder('p', ...ids), holder('o'), ...ids.map((id) => tab(id, `https://a.example/?page=${id}`))];
  const made = world();
  const result = await made.importing.run(ArcSidebarReader.read(sidebarFile(items, [space('S', 'p', 'o')])), ALL, nothing);
  assert.equal(result.links, 120);
  assert.equal(made.pauses, 2);
});
