import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ArcSidebarReader } from '../../../src/settings/arcimport/ArcSidebarReader.js';
import { ImportReport } from '../../../src/settings/arcimport/ImportReport.js';
import { EXAMPLE, OPTIONS, outline, world } from './fakes.js';

const sidebar = ArcSidebarReader.read(EXAMPLE);
const ALL = { favorites: true, spaces: new Set([0, 1]), openTabs: true };
const nothing = (): void => undefined;

test('creates a missing workspace after its bookmarks', async () => {
  const { importing, asked, chrome } = world();
  const steps: string[] = [];
  const result = await importing.run(sidebar, ALL, (step) => steps.push(step.kind === 'space' ? step.name : step.kind));
  assert.deepEqual(steps, ['favorites', 'Home', 'Work', 'workspaces']);
  assert.deepEqual(asked, [{ names: ['Home', 'Work'], created: chrome.created }]);
  assert.equal(result.workspaces, 2);
});

test('keeps the bookmarks of a workspace that could not be created', async () => {
  const { importing, chrome } = world({ outcome: () => ({ created: 0, missing: ['Work'] }) });
  const result = await importing.run(sidebar, ALL, nothing);
  assert.deepEqual([result.complete, result.missingWorkspaces], [true, ['Work']]);
  assert.deepEqual(outline(chrome, 'Work'), ['Code + Docs/', '  Code https://code.example/', '  Docs https://docs.example/']);
  assert.ok(ImportReport.lines(result).some((line) => line.startsWith('Not created yet: Work.')));
});

test('logs no title or address of the imported file', async () => {
  const requests: unknown[] = [];
  const original = globalThis.fetch;
  globalThis.fetch = (input): Promise<Response> => (requests.push(input), Promise.reject(new Error('no network')));
  try {
    const { importing, chrome, sink } = world();
    chrome.failing.add('create');
    await importing.run(sidebar, ALL, nothing);
    chrome.failing.clear();
    await importing.run(sidebar, ALL, nothing);
    assert.deepEqual(sink.lines.map(([level]) => level), ['warn']);
    assert.doesNotMatch(JSON.stringify(sink.lines), /example|Calendar|Mail|Trips|Home|create/);
    assert.deepEqual(requests, []);
  } finally {
    globalThis.fetch = original;
  }
});

test('says how many favorites and folders are not shown', async () => {
  const { importing } = world({ options: { ...OPTIONS, maxTiles: 2, maxDepth: 1 } });
  const result = await importing.run(sidebar, ALL, nothing);
  assert.deepEqual([result.favoritesBeyondGrid, result.foldersTooDeep, result.notWebPages], [1, 1, 2]);
});
