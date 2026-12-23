import { test } from 'node:test';
import assert from 'node:assert/strict';
import { UnreadRule } from '../../../src/modules/unreaddot/UnreadRule.js';

test('the unread rule reads a leading count in the title', () => {
  ['(3) Home / X', '(12) WhatsApp', '(3 new) Lab'].forEach((title) => assert.equal(UnreadRule.matches(title), true, title));
  ['(0) Lab', 'Home / X', 'Inbox (3)', '(Draft) Lab'].forEach((title) => assert.equal(UnreadRule.matches(title), false, title));
  assert.equal(UnreadRule.matches(undefined), false);
});
