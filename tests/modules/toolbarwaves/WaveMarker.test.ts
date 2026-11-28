import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WaveMarker } from '../../../src/modules/toolbarwaves/WaveMarker.js';
import { BodyDocument, MARK, asBodyDocument, bodyMark } from './fakes.js';

test('marks the body with the chosen wave', () => {
  const document = new BodyDocument();
  const marker = new WaveMarker(asBodyDocument(document));
  assert.equal(document.body.hasAttribute(MARK), false);
  marker.apply('ripple');
  assert.equal(bodyMark(document), 'ripple');
  marker.apply('breaking-wave');
  assert.equal(bodyMark(document), 'breaking-wave');
  marker.apply('still-water');
  assert.equal(bodyMark(document), 'still-water');
  marker.apply(null);
  assert.equal(document.body.hasAttribute(MARK), false);
  marker.apply('swell');
  assert.equal(bodyMark(document), 'swell');
  marker.remove();
  assert.equal(document.body.hasAttribute(MARK), false);
});

test('removes a mark that is not there without failing', () => {
  const document = new BodyDocument();
  const marker = new WaveMarker(asBodyDocument(document));
  marker.apply(null);
  marker.remove();
  assert.equal(document.body.hasAttribute(MARK), false);
});
