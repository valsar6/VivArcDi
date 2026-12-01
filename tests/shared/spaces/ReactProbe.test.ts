import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShapeGuards } from '../../../src/core/boot/ShapeGuards.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { ReactInternals } from '../../../src/shared/spaces/ReactInternals.js';
import { ReactProbe } from '../../../src/shared/spaces/ReactProbe.js';
import { FakeElement, SilentSink } from '../../loader/fakes.js';

const FIBER = '__reactFiber$abc';

const catalogOf = (): { get: (name: string) => string } => ({ get: () => '#browser' });

const documentOf = (element: FakeElement | null): Document => ({ querySelector: () => element }) as unknown as Document;

const probeOf = (element: FakeElement | null): ReactProbe => new ReactProbe(documentOf(element), catalogOf());

const withFiber = (): FakeElement => Object.assign(new FakeElement(), { [FIBER]: {} });

test('React probe passes when the interface carries a fiber', () => {
  assert.equal(probeOf(withFiber()).holds(), true);
  const browser = new FakeElement();
  browser.append(withFiber());
  assert.equal(probeOf(browser).holds(), true);
});

test('React probe fails without a fiber and never throws', () => {
  const fail = (): never => {
    throw new Error('no lookup');
  };
  const throwing = Object.defineProperty({}, 'querySelector', { get: fail }) as unknown as Document;
  assert.equal(probeOf(null).holds(), false);
  assert.equal(probeOf(new FakeElement()).holds(), false);
  assert.equal(new ReactProbe(throwing, catalogOf()).holds(), false);
});

test('a missing React shape at first use warns once', () => {
  const sink = new SilentSink();
  const guards = new ShapeGuards(new Logger('test:shape', sink));
  const first = new ReactInternals(guards);
  const second = new ReactInternals(guards);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    assert.equal(first.renameHooks({} as Element), null);
    assert.equal(second.renameHooks({} as Element), null);
  }
  const warnings = sink.lines.filter((line) => String(line[2]).startsWith('Vivaldi UI shape:'));
  assert.equal(warnings.length, 1);
});
