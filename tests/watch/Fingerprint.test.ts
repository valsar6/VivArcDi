import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { Fingerprint } from '../../scripts/watch/Fingerprint.js';
import { comment } from './fakes.js';

const NAMES_OF_ISSUE_640 = [
  'dragging a tile makes the grid follow the new order',
  'the active tab shows the light pill with a shadow in the sidebar',
  'the bar widened by the pointer shows the three rows in their full form',
];

test('finds an existing triage comment by its fingerprint marker', () => {
  const fingerprint = Fingerprint.of(['a', 'b']);
  const comments = [
    comment('a report', '2026-12-01T00:00:00Z'),
    comment(`${Fingerprint.marker(fingerprint)}\n\n### Agent triage`, '2026-12-02T00:00:00Z', 'valsar6'),
  ];
  assert.deepEqual(Fingerprint.findIn(comments), [fingerprint]);
});

test('does not depend on the order of the failing checks', () => {
  assert.equal(Fingerprint.of(['b', 'a']), Fingerprint.of(['a', 'b']));
  assert.notEqual(Fingerprint.of(['a']), Fingerprint.of(['a', 'b']));
});

test('differs from the manual comment on issue 640, which hashed a trailing newline', () => {
  const manual = 'cb3311408eaefa4569a4bac49d9ddcc1aaf3af45f25e7c08ea6b729fa25a5089';
  const lines = [...NAMES_OF_ISSUE_640].sort().map((name) => `${name}\n`).join('');
  assert.equal(createHash('sha256').update(lines).digest('hex'), manual);
  assert.notEqual(Fingerprint.of(NAMES_OF_ISSUE_640), manual);
});
