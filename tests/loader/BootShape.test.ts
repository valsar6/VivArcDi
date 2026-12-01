import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp, events, linesOf, summaryOf } from './boot.js';
import type { SilentSink } from './fakes.js';

const MARKER = { 'activation-marker': { enabled: true } };
const CLEAN_SUMMARY =
  'self-check: active, 2 of 2 modules started, 0 failed (VivArcDi 0.1.0, Vivaldi 8.1.3740.12, selectors 8.1); off: 0 in config, 0 for this window, 0 by options; undefined selectors: 0';

const shapeWarnings = (sink: SilentSink): string[] =>
  linesOf(sink, '[test:boot]')
    .filter(([level]) => level === 'warn')
    .map((line) => line.slice(2).join(' '))
    .filter((text) => text.startsWith('Vivaldi UI shape:'));

test('boot runs the registered probes once after the modules', async () => {
  events.length = 0;
  const { app } = createApp({ modules: { 'probe-recorder': { enabled: true } } });
  await app.start();
  assert.deepEqual(events, ['start', 'probe']);
  await app.stop();
});

test("boot warns when Vivaldi's React shape is missing", async () => {
  const { app, sink } = createApp({ modules: { 'react-user': { enabled: true }, ...MARKER } });
  await app.start();
  assert.deepEqual(shapeWarnings(sink), ['Vivaldi UI shape: a React fiber on the browser element or its children']);
  const summary = summaryOf(sink);
  assert.equal(summary?.level, 'warn');
  assert.match(summary?.text ?? '', /shape warnings: 1$/);
  await app.stop();
});

test("boot stays silent when Vivaldi's React shape is present", async () => {
  const { app, browser, sink } = createApp({ modules: { 'react-user': { enabled: true }, ...MARKER } });
  Object.assign(browser, { '__reactFiber$test': {} });
  await app.start();
  assert.deepEqual(shapeWarnings(sink), []);
  assert.deepEqual(summaryOf(sink), { level: 'info', text: CLEAN_SUMMARY });
  await app.stop();
});
