import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ShapeGuards } from '../../../src/core/boot/ShapeGuards.js';
import type { ShapeProbe } from '../../../src/core/boot/ShapeGuards.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SilentSink } from '../../loader/fakes.js';

const probe = (name: string, holds: () => boolean): ShapeProbe => ({ name, expects: `expect ${name}`, holds });

const guardsOf = (sink: SilentSink = new SilentSink()): ShapeGuards => new ShapeGuards(new Logger('test:shape', sink));

test('run reports a throwing probe as a finding', () => {
  const guards = guardsOf();
  const throws = (): boolean => {
    throw new Error('boom');
  };
  guards.add(probe('throws', throws));
  guards.add(probe('holds', () => true));
  assert.deepEqual(guards.run(), [{ name: 'throws', expects: 'expect throws' }]);
});

test('a second probe with the same name replaces the first', () => {
  const guards = guardsOf();
  const calls: string[] = [];
  guards.add(probe('same', () => (calls.push('first'), false)));
  guards.add(probe('same', () => (calls.push('second'), true)));
  assert.deepEqual(guards.run(), []);
  assert.deepEqual(calls, ['second']);
});

test('report logs once per key', () => {
  const sink = new SilentSink();
  const guards = guardsOf(sink);
  guards.report('key', 'first text');
  guards.report('key', 'second text');
  guards.report('other', 'another text');
  assert.deepEqual(sink.lines, [
    ['warn', '[test:shape]', 'Vivaldi UI shape: first text'],
    ['warn', '[test:shape]', 'Vivaldi UI shape: another text'],
  ]);
});

test('run keeps the order of the probes', () => {
  const guards = guardsOf();
  guards.add(probe('b', () => false));
  guards.add(probe('a', () => false));
  guards.add(probe('c', () => false));
  assert.deepEqual(
    guards.run().map((finding) => finding.name),
    ['b', 'a', 'c'],
  );
});
