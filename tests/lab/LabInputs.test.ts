import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LabInputError, LabInputs } from '../../scripts/lab/LabInputs.js';

function problems(raw: Record<string, string | undefined>): string[] {
  try {
    LabInputs.parse(raw);
  } catch (error) {
    assert.ok(error instanceof LabInputError);
    return error.message.split('\n');
  }
  return [];
}

test('the selection is split at semicolons', () => {
  const inputs = LabInputs.parse({ ref: 'fix/x', only: ' 080 ; a, b c ;;097' });

  assert.deepEqual(inputs.only, ['080', 'a, b c', '097']);
  assert.deepEqual(LabInputs.parse({ ref: 'fix/x', only: '080;080; 097' }).only, ['080', '097']);
  assert.deepEqual(LabInputs.parse({ ref: 'fix/x', only: '' }).only, []);
});

test('the inputs name the field that is wrong', () => {
  assert.deepEqual(LabInputs.parse({ ref: 'v0.93.4', channel: '', repeat: '', full: '' }), {
    ref: 'v0.93.4', channel: 'stable', version: null, only: [], repeat: 1, full: false, compare: false,
  });
  assert.deepEqual(
    LabInputs.parse({ ref: 'fix/x', channel: 'snapshot', only: '080', repeat: '10', full: 'true', compare: 'true' }),
    { ref: 'fix/x', channel: 'snapshot', version: null, only: ['080'], repeat: 10, full: true, compare: true },
  );
  assert.deepEqual(problems({ ref: 'fix/x', channel: 'beta' }), ['Input "channel" must be stable or snapshot, got "beta".']);
  for (const repeat of ['0', '11', 'two', '1.5', '01x']) {
    assert.deepEqual(problems({ ref: 'fix/x', repeat }), [`Input "repeat" must be a whole number from 1 to 10, got "${repeat}".`]);
  }
  assert.deepEqual(problems({ ref: 'fix/x', full: 'yes' }), ['Input "full" must be true or false, got "yes".']);
  for (const ref of [undefined, '', '-x', 'a..b', 'a b', '/x']) {
    assert.match(problems({ ref })[0] ?? '', /^Input "ref" /);
  }
  assert.deepEqual(
    problems({ channel: 'beta', repeat: '12', compare: 'no' }).map((line) => /^Input "(\w+)"/.exec(line)?.[1]),
    ['ref', 'channel', 'repeat', 'compare'],
  );
});

test('a pinned Vivaldi version is an upstream version number', () => {
  assert.equal(LabInputs.parse({ ref: 'fix/x', version: '8.3.4191.59' }).version, '8.3.4191.59');
  assert.equal(LabInputs.parse({ ref: 'fix/x', version: '' }).version, null);
  for (const version of ['8', 'latest', '8.3.4191.59-1', '8.3;rm', ' 8.3']) {
    assert.deepEqual(problems({ ref: 'fix/x', version }), [`Input "version" must be a Vivaldi version like 8.3.4191.59, got "${version}".`]);
  }
});
