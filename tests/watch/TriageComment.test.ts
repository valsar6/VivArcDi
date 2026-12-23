import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Fingerprint } from '../../scripts/watch/Fingerprint.js';
import { TriageComment } from '../../scripts/watch/TriageComment.js';
import type { CommentContent } from '../../scripts/watch/TriageComment.js';
import { RUN_URL } from './fakes.js';

const FINGERPRINT = Fingerprint.of(['a']);

function content(changes: Partial<CommentContent> = {}): CommentContent {
  return { runUrl: RUN_URL, sha: 'abcdef0123456789', fingerprint: FINGERPRINT, text: 'the triage', privatePaths: [], ...changes };
}

test('puts the marker on the first line and the run in the footer', () => {
  assert.equal(
    TriageComment.build(content()),
    [
      Fingerprint.marker(FINGERPRINT),
      '',
      '### Agent triage',
      '',
      'the triage',
      '',
      `_Run: ${RUN_URL} · commit abcdef0 · fingerprint ${FINGERPRINT}_`,
    ].join('\n'),
  );
});

test('cuts a reply longer than a GitHub comment', () => {
  const body = TriageComment.build(content({ text: 'x'.repeat(70000) }));
  assert.ok(body.includes(`${'x'.repeat(60000)}\n(cut: the reply was longer than a GitHub comment)\n`));
  assert.ok(!body.includes('x'.repeat(60001)));
  assert.ok(body.length < 65536);
});

test('replaces local paths, the longest first', () => {
  const text = 'see /home/op/cache/src-1/a.ts, /home/op/cache/1-2/report.json and /home/op/notes';
  const body = TriageComment.build(
    content({
      text,
      privatePaths: [
        ['/home/op', '<repo>'],
        ['/home/op/cache/1-2', '<artifact>'],
        ['/home/op/cache/src-1', '<repo>'],
      ],
    }),
  );
  assert.ok(body.includes('see <repo>/a.ts, <artifact>/report.json and <repo>/notes'));
  assert.ok(!body.includes('/home/op'));
});
