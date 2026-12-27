import { afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { BrowserPrefs } from '../../../src/core/browser/BrowserPrefs.js';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { Logger } from '../../../src/core/support/Logger.js';
import { ToolbarWaves } from '../../../src/modules/toolbarwaves/ToolbarWaves.js';
import { TOOLBAR_WAVES_OPTIONS } from '../../../src/modules/toolbarwaves/ToolbarWavesOptions.js';
import type { ToolbarWavesOptions } from '../../../src/modules/toolbarwaves/ToolbarWavesOptions.js';
import type { WaveChoice } from '../../../src/modules/toolbarwaves/WaveController.js';
import { WaveStore } from '../../../src/modules/toolbarwaves/WaveStore.js';
import type { WaveData } from '../../../src/modules/toolbarwaves/WaveDataMapper.js';
import type { WaveId } from '../../../src/modules/toolbarwaves/WaveStrategy.js';
import { SilentSink } from '../../loader/fakes.js';
import { MemoryStorage } from '../reopen/fakes.js';
import { BodyDocument, FakePrefs, MARK, RIPPLE, VIVALDI_DEFAULTS, WritablePrefs, asBodyDocument, bodyMark, settle } from './fakes.js';
import type { ToolbarLists } from '../../../src/modules/toolbarwaves/WaveStrategy.js';

interface WaveService {
  waves: readonly WaveData[];
  current(): WaveId | null;
  needsConfirmation(id: WaveId): boolean;
  choose(id: WaveId, choice: WaveChoice): Promise<void>;
  onChange(listener: (current: WaveId | null) => void): () => void;
}

const SERVICE_KEY = Symbol.for('vivarcdi.waves');
const WARNING = 'the toolbar waves are off: Vivaldi has no writable toolbar lists';

const isService = (value: unknown): value is WaveService =>
  typeof value === 'object' && value !== null && 'choose' in value && 'waves' in value && 'current' in value;

const published = (): WaveService | null => {
  const value: unknown = Reflect.get(globalThis, SERVICE_KEY);
  return isService(value) ? value : null;
};

const selectors = new SelectorCatalog(
  {
    toolbarBefore: '.toolbar-tabbar-before',
    toolbarAfter: '.toolbar-tabbar-after',
    nestedButtons: '.tabbar-nested-buttons',
    trashButton: ':is(.toolbar-tabbar-before, .toolbar-tabbar-after) [data-name="TabsTrash"]',
  },
  'test',
);

interface Setup {
  context: ModuleContext<ToolbarWavesOptions>;
  prefs: FakePrefs;
  document: BodyDocument;
  storage: MemoryStorage;
  sink: SilentSink;
}

function setUp(prefs: FakePrefs = new WritablePrefs(VIVALDI_DEFAULTS), options: Partial<ToolbarWavesOptions> = {}): Setup {
  const document = new BodyDocument();
  const storage = new MemoryStorage();
  const sink = new SilentSink();
  const context = {
    document: asBodyDocument(document),
    selectors,
    logger: new Logger('test', sink),
    options: { ...TOOLBAR_WAVES_OPTIONS.defaults, ...options },
    prefs: new BrowserPrefs(prefs),
    storage,
  } as unknown as ModuleContext<ToolbarWavesOptions>;
  return { context, prefs, document, storage, sink };
}

async function started(prefs?: FakePrefs, options: Partial<ToolbarWavesOptions> = {}): Promise<Setup & { module: ToolbarWaves }> {
  const setup = setUp(prefs, options);
  const module = new ToolbarWaves();
  await module.start(setup.context);
  await settle();
  return { ...setup, module };
}

const warnings = (sink: SilentSink): unknown[][] => sink.lines.filter(([level]) => level === 'warn');

afterEach(() => Reflect.deleteProperty(globalThis, SERVICE_KEY));

test('does not start without writable toolbar lists', async () => {
  const unwritable = await started(new FakePrefs(VIVALDI_DEFAULTS));
  assert.equal(published(), null);
  assert.equal(warnings(unwritable.sink).length, 1);
  assert.ok(warnings(unwritable.sink)[0]?.includes(WARNING));
  assert.equal(unwritable.document.body.hasAttribute(MARK), false);
  unwritable.module.stop();
  const missing = await started(new WritablePrefs(null));
  assert.equal(published(), null);
  assert.equal(warnings(missing.sink).length, 1);
  assert.ok(warnings(missing.sink)[0]?.includes(WARNING));
  assert.deepEqual(missing.prefs.writes, []);
  missing.module.stop();
});

test('stays out of private windows', () => {
  assert.equal(ToolbarWaves.privateWindows, 'never');
  assert.equal(ToolbarWaves.id, 'toolbar-waves');
});

test('exposes the four waves and a service to choose one', async () => {
  const { module, prefs } = await started();
  const service = published();
  assert.ok(service);
  assert.deepEqual(
    service.waves.map(({ id, name, italianName }) => [id, name, italianName]),
    [
      ['still-water', 'Still water', "Specchio d'acqua"],
      ['ripple', 'Ripple', 'Increspatura'],
      ['swell', 'Swell', 'Flutto'],
      ['breaking-wave', 'Breaking wave', 'Cavallone'],
    ],
  );
  assert.deepEqual(JSON.parse(JSON.stringify(service.waves)), service.waves);
  assert.equal(service.current(), null);
  assert.equal(service.needsConfirmation('ripple'), false);
  const seen: Array<WaveId | null> = [];
  const stop = service.onChange((current) => seen.push(current));
  await service.choose('ripple', { confirmed: false });
  assert.equal(service.current(), 'ripple');
  assert.deepEqual(seen, ['ripple']);
  assert.deepEqual(prefs.lists(), RIPPLE);
  stop();
  module.stop();
  assert.equal(published(), null);
});

test('marks the body through the service and clears it on stop', async () => {
  const { module, document } = await started();
  await published()?.choose('swell', { confirmed: false });
  assert.equal(bodyMark(document), 'swell');
  module.stop();
  assert.equal(document.body.hasAttribute(MARK), false);
});

test('writes nothing while it starts with the option none', async () => {
  const { module, prefs, storage, document } = await started(new WritablePrefs(VIVALDI_DEFAULTS), { wave: 'none' });
  assert.deepEqual(prefs.writes, []);
  assert.equal(storage.items.size, 0);
  assert.equal(document.body.hasAttribute(MARK), false);
  module.stop();
});

test('chooses the wave of the option when none is stored', async () => {
  const { module, prefs, document } = await started(new WritablePrefs(VIVALDI_DEFAULTS), { wave: 'ripple' });
  assert.deepEqual(prefs.lists(), RIPPLE);
  assert.equal(bodyMark(document), 'ripple');
  module.stop();
});

test('leaves a stored choice alone when the option names a wave', async () => {
  const first = await started(new WritablePrefs(VIVALDI_DEFAULTS));
  await published()?.choose('swell', { confirmed: false });
  first.module.stop();
  const lists: ToolbarLists = first.prefs.lists();
  const again = setUp(new WritablePrefs(lists), { wave: 'ripple' });
  again.storage.items = new Map(first.storage.items);
  const module = new ToolbarWaves();
  await module.start(again.context);
  await settle();
  assert.equal(published()?.current(), 'swell');
  assert.deepEqual(again.prefs.writes, []);
  assert.equal(new WaveStore(again.storage).read().wave, 'swell');
  module.stop();
});
