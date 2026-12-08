import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GuardedStorage } from '../../../src/core/boot/GuardedStorage.js';
import { PersistentStorage } from '../../../src/core/browser/PersistentStorage.js';
import { PinnedExtensions } from '../../../src/modules/addressactions/PinnedExtensions.js';
import type { NoticeBoard } from '../../../src/core/dom/Notices.js';
import { silentLogger } from '../reopen/fakes.js';

const KEY = 'vivarcdi.pinnedExtensions';
const NO_NOTICES: NoticeBoard = { once: (): void => undefined, show: (): void => undefined };

function setUp(saved?: string): { pinned: PinnedExtensions; storage: GuardedStorage } {
  const entries: Array<[string, string]> = saved === undefined ? [] : [[KEY, saved]];
  const memory = new PersistentStorage(new Map(entries), null, undefined, silentLogger());
  const storage = new GuardedStorage(memory, NO_NOTICES, silentLogger());
  return { pinned: new PinnedExtensions(storage), storage };
}

test('starts with no pinned extension', () => {
  const { pinned } = setUp();
  assert.deepEqual(pinned.ids(), []);
  assert.equal(pinned.has('abc'), false);
});

test('pins and unpins ids and saves them as a bare array', () => {
  const { pinned, storage } = setUp();
  pinned.pin('abc');
  pinned.pin('def');
  pinned.pin('abc');
  assert.deepEqual(pinned.ids(), ['abc', 'def']);
  assert.equal(pinned.has('def'), true);
  assert.equal(storage.getItem(KEY), '["abc","def"]');
  pinned.unpin('abc');
  assert.deepEqual(pinned.ids(), ['def']);
  assert.equal(storage.getItem(KEY), '["def"]');
});

test('an id that is not installed stays stored', () => {
  const { pinned, storage } = setUp('["gone"]');
  pinned.pin('abc');
  pinned.unpin('abc');
  assert.deepEqual(pinned.ids(), ['gone']);
  assert.equal(storage.getItem(KEY), '["gone"]');
});

test('skips saved entries that are not ids', () => {
  assert.deepEqual(setUp('["abc",3,null,"def"]').pinned.ids(), ['abc', 'def']);
  assert.deepEqual(setUp('{"abc":true}').pinned.ids(), []);
});

test('tells its listeners when the pinned set changes, until they leave', () => {
  const { pinned } = setUp();
  let changes = 0;
  const leave = pinned.onChange(() => void (changes += 1));
  pinned.pin('abc');
  pinned.pin('abc');
  pinned.unpin('def');
  pinned.unpin('abc');
  assert.equal(changes, 2);
  leave();
  pinned.pin('abc');
  assert.equal(changes, 2);
});
