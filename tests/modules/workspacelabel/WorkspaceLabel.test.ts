import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { BrowserPrefs } from '../../../src/core/browser/BrowserPrefs.js';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { SilentSink } from '../../loader/fakes.js';
import { BodyDocument, FakePrefs, asBodyDocument, settle } from '../toolbarwaves/fakes.js';

const PREF = 'vivaldi.workspaces.button.show_name';
const MARKER = 'data-vivarcdi-workspace-name';

interface Started {
  stop(): void;
}

interface Source {
  WorkspaceLabel: new () => Started & { start(context: ModuleContext): Promise<void> };
}

async function load(): Promise<Source> {
  return (await import(new URL('../../../src/modules/workspacelabel/WorkspaceLabel.js', import.meta.url).href)) as Source;
}

interface Setup {
  context: ModuleContext;
  prefs: FakePrefs;
  document: BodyDocument;
  sink: SilentSink;
}

function setUp(prefs: FakePrefs = new FakePrefs(null), available = true): Setup {
  const document = new BodyDocument();
  const sink = new SilentSink();
  const context = {
    document: asBodyDocument(document),
    logger: new Logger('test', sink),
    prefs: new BrowserPrefs(available ? prefs : undefined),
  } as unknown as ModuleContext;
  return { context, prefs, document, sink };
}

const marker = (document: BodyDocument): string | null => document.body.getAttribute(MARKER);

const FRAMES = { requestAnimationFrame: (run: () => void): number => Number(setImmediate(run)), cancelAnimationFrame: (handle: number): void => void handle };
let saved: Partial<typeof FRAMES> = {};

beforeEach(() => {
  const host = globalThis as Partial<typeof FRAMES>;
  saved = { ...(host.requestAnimationFrame ? { requestAnimationFrame: host.requestAnimationFrame } : {}), ...(host.cancelAnimationFrame ? { cancelAnimationFrame: host.cancelAnimationFrame } : {}) };
  Object.assign(globalThis, FRAMES);
});

afterEach(() => {
  Object.assign(globalThis, saved);
});

test('marks the body while the workspace name is off', async () => {
  const { WorkspaceLabel } = await load();
  const off = setUp();
  off.prefs.values.set(PREF, false);
  const module = new WorkspaceLabel();

  await module.start(off.context);
  await settle();
  assert.equal(marker(off.document), 'hidden');

  module.stop();
  assert.equal(marker(off.document), null);

  const on = setUp();
  on.prefs.values.set(PREF, true);
  await new WorkspaceLabel().start(on.context);
  await settle();
  assert.equal(marker(on.document), null);

  const missing = setUp(new FakePrefs(null), false);
  await new WorkspaceLabel().start(missing.context);
  await settle();
  assert.equal(marker(missing.document), null);
  assert.deepEqual(missing.sink.lines.map(([level]) => level), ['warn']);
});

test('follows show_name when it changes', async () => {
  const { WorkspaceLabel } = await load();
  const { context, prefs, document } = setUp();
  prefs.values.set(PREF, true);
  const module = new WorkspaceLabel();
  await module.start(context);
  await settle();
  assert.equal(marker(document), null);

  prefs.edit(PREF, false);
  await settle();
  assert.equal(marker(document), 'hidden');

  prefs.edit('vivaldi.other', false);
  prefs.edit(PREF, true);
  await settle();
  assert.equal(marker(document), null);

  module.stop();
  prefs.edit(PREF, false);
  await settle();
  assert.equal(marker(document), null);
  assert.equal(prefs.listeners.size, 0);
});
