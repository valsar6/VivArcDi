import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ChartMark } from '../../../src/shared/icons/ChartMark.js';
import { asDocument } from '../../core/dom.js';
import type { DomNode } from '../../core/dom.js';
import { SvgDocument } from './fakes.js';

const COLORS = ['fill', 'stroke', 'color', 'style'];

test('a sea mark has no color of its own and is hidden from readers', () => {
  const document = asDocument(new SvgDocument());
  const marks = [ChartMark.buoy(document), ChartMark.spyglass(document), ChartMark.lighthouse(document)] as unknown as DomNode[];
  assert.deepEqual(marks.map((mark) => mark.getAttribute('data-vivarcdi-chart-mark')), ['buoy', 'spyglass', 'lighthouse']);
  for (const mark of marks) {
    assert.equal(mark.getAttribute('stroke'), 'currentColor');
    assert.equal(mark.getAttribute('fill'), 'none');
    assert.equal(mark.getAttribute('aria-hidden'), 'true');
    assert.equal(mark.getAttribute('focusable'), 'false');
    assert.ok(mark.children.length > 0);
    assert.ok(mark.children.every((shape) => COLORS.every((name) => !shape.hasAttribute(name))));
  }
});
