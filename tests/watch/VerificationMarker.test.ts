import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Fingerprint } from '../../scripts/watch/Fingerprint.js';
import { VerificationMarker } from '../../scripts/watch/VerificationMarker.js';

const FINGERPRINT = Fingerprint.of(['first check']);
const OTHER = Fingerprint.of(['second check']);
const COMMIT = 'd'.repeat(40);
const record = (outcome: 'pass' | 'reproduced'): object => ({ outcome, commit: COMMIT, at: '' });

const comment = (body: string): { body: string } => ({ body });

test('finds a verification comment by its fingerprint marker', () => {
  const comments = [comment('a human note'), comment(`text\n\n${VerificationMarker.marker(FINGERPRINT, COMMIT, 'pass')}\n`)];

  assert.deepEqual(VerificationMarker.findIn(comments, FINGERPRINT), [record('pass')]);
  assert.deepEqual(VerificationMarker.findIn(comments, OTHER), []);
});

test('reads each outcome back', () => {
  const comments = [
    comment(VerificationMarker.marker(FINGERPRINT, COMMIT, 'reproduced')),
    comment(VerificationMarker.marker(FINGERPRINT, COMMIT, 'pass')),
  ];

  assert.deepEqual(VerificationMarker.findIn(comments, FINGERPRINT), [record('reproduced'), record('pass')]);
});

test('does not take a triage marker for a verification marker', () => {
  assert.deepEqual(VerificationMarker.findIn([comment(Fingerprint.marker(FINGERPRINT))], FINGERPRINT), []);
  assert.deepEqual(Fingerprint.findIn([comment(VerificationMarker.marker(FINGERPRINT, COMMIT, 'pass'))]), []);
});

test('ignores a marker that does not end the comment', () => {
  const quoted = comment(`${VerificationMarker.marker(FINGERPRINT, COMMIT, 'pass')}\n\n_Run: a triage footer_`);

  assert.deepEqual(VerificationMarker.findIn([quoted], FINGERPRINT), []);
});
