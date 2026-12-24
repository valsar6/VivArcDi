import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WatchAuthors } from '../../scripts/watch/WatchAuthors.js';

test('knows the watch by every spelling of the Actions bot', () => {
  for (const login of ['app/github-actions', 'github-actions[bot]', 'github-actions']) {
    assert.ok(WatchAuthors.isWatch(login), login);
  }
  assert.ok(!WatchAuthors.isWatch('valsar6'));
});

test('trusts the comments of the watch and of the members of the repository only', () => {
  assert.ok(WatchAuthors.isTrusted('github-actions', 'NONE'));
  for (const association of ['OWNER', 'MEMBER', 'COLLABORATOR']) {
    assert.ok(WatchAuthors.isTrusted('someone', association), association);
  }
  for (const association of ['CONTRIBUTOR', 'FIRST_TIME_CONTRIBUTOR', 'NONE', '']) {
    assert.ok(!WatchAuthors.isTrusted('someone', association), association);
  }
});
