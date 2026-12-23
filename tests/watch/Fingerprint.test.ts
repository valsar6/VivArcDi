import { test } from 'node:test';
import assert from 'node:assert/strict';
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

test('reproduces the fingerprints of the triage comments already posted', () => {
  assert.equal(Fingerprint.of([...NAMES_OF_ISSUE_640].reverse()), 'cb3311408eaefa4569a4bac49d9ddcc1aaf3af45f25e7c08ea6b729fa25a5089');
  assert.equal(
    Fingerprint.of(['the caret applies a wave from the panel bar']),
    'e021c57b846c1c101986cfa298cdf5c76a2948dcc2e494f6f759fcde9fe5d42e',
  );
  assert.equal(
    Fingerprint.of(['the menu of a pinned tile unpins one tab and closes another']),
    '0e961bd15badce610d03a1294f7dc4e744a68fb6642e98b4fa10a28ac94fb09b',
  );
});
