import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isRemoteTruthy, throwIfThrown } from '../../scripts/live/cdp/RemoteValue.js';

test('a DOM node counts as truthy and null as falsy without copying the value', () => {
  assert.equal(isRemoteTruthy({ type: 'object', subtype: 'node', objectId: '1' }), true);
  assert.equal(isRemoteTruthy({ type: 'object', subtype: 'null', value: null }), false);
});

test('a remote primitive is tested as Boolean would test it', () => {
  assert.equal(isRemoteTruthy({ type: 'boolean', value: false }), false);
  assert.equal(isRemoteTruthy({ type: 'string', value: '' }), false);
  assert.equal(isRemoteTruthy({ type: 'number', value: 3 }), true);
  assert.equal(isRemoteTruthy({ type: 'number', unserializableValue: 'NaN' }), false);
  assert.equal(isRemoteTruthy({ type: 'undefined' }), false);
  assert.equal(isRemoteTruthy({ type: 'function', objectId: '2' }), true);
});

test('a reply that reports an exception throws its description', () => {
  assert.throws(() => throwIfThrown({ exceptionDetails: { exception: { description: 'boom' } } }), /boom/);
  assert.doesNotThrow(() => throwIfThrown({ result: {} }));
});
