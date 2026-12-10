import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseTagCommit } from '../../scripts/release/ReleaseGateway.js';

test('parseTagCommit prefers the peeled commit of an annotated tag', () => {
  const output = 'aaa111\trefs/tags/v0.93.0\nbbb222\trefs/tags/v0.93.0^{}\n';
  assert.equal(parseTagCommit(output), 'bbb222');
});

test('parseTagCommit reads a lightweight tag and an absent one', () => {
  assert.equal(parseTagCommit('aaa111\trefs/tags/v0.93.0\n'), 'aaa111');
  assert.equal(parseTagCommit(''), null);
});
