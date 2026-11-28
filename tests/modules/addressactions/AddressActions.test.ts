import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { Logger } from '../../../src/core/support/Logger.js';
import type { ModuleContext } from '../../../src/core/boot/Module.js';
import { SelectorCatalog } from '../../../src/core/dom/SelectorCatalog.js';
import { CopyDocument, FakeClipboard } from '../copyurl/fakes.js';
import { SilentSink } from '../../loader/fakes.js';
import { AddressActions } from '../../../src/modules/addressactions/AddressActions.js';
import { ADDRESS_ACTIONS_OPTIONS } from '../../../src/modules/addressactions/AddressActionsOptions.js';
import type { AddressActionsOptions } from '../../../src/modules/addressactions/AddressActionsOptions.js';
import { AddressElement, AddressTabs, PointerFakes, SITE_INFO_MISSING, buttonsOf, idsOf } from './fakes.js';

class FakeObserver {
  public observe(): void {}

  public disconnect(): void {}
}

const pointers = new PointerFakes();
let savedObserver: unknown;

beforeEach(() => {
  savedObserver = Reflect.get(globalThis, 'MutationObserver');
  Object.assign(globalThis, { MutationObserver: FakeObserver });
  pointers.install();
});

afterEach(() => {
  Object.assign(globalThis, { MutationObserver: savedObserver });
  pointers.restore();
});

const selectors = new SelectorCatalog(
  { browser: '#browser', addressFieldBox: '#address-box', siteInfoButton: '#site-info' },
  'test',
);
const settle = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));
const URL = 'https://active.example/';

interface Setup {
  context: ModuleContext<AddressActionsOptions>;
  box: AddressElement;
  native: AddressElement;
  tabs: AddressTabs;
  clipboard: FakeClipboard;
  sink: SilentSink;
  touched: string[];
}

function setUp(options: Partial<AddressActionsOptions> = {}, withNative = true): Setup {
  const box = new AddressElement('div');
  const native = new AddressElement('button');
  const clipboard = new FakeClipboard();
  const elements: Record<string, AddressElement> = { '#browser': new AddressElement('div'), '#address-box': box };
  if (withNative) {
    elements['#site-info'] = native;
  }
  const document = new CopyDocument(elements, clipboard);
  const active = { id: 2, active: true, currentWindow: true, url: URL };
  const tabs = new AddressTabs([active]);
  const sink = new SilentSink();
  const touched: string[] = [];
  const storage = new Proxy({}, { get: (_target, key): undefined => void touched.push(String(key)) });
  const context = {
    document,
    selectors,
    logger: new Logger('test', sink),
    options: { ...ADDRESS_ACTIONS_OPTIONS.defaults, ...options },
    tabs,
    storage,
  } as unknown as ModuleContext<AddressActionsOptions>;
  return { context, box, native, tabs, clipboard, sink, touched };
}

async function started(options: Partial<AddressActionsOptions> = {}, withNative = true): Promise<Setup & { module: AddressActions }> {
  const setup = setUp(options, withNative);
  const module = new AddressActions();
  await module.start(setup.context);
  await settle();
  return { ...setup, module };
}

test('site controls is not drawn without the native button', async () => {
  const { module, box, sink } = await started({}, false);
  assert.deepEqual(idsOf(box), ['copyLink']);
  const warnings = sink.lines.filter(([level]) => level === 'warn');
  assert.deepEqual(warnings.map((line) => line.at(-1)), [SITE_INFO_MISSING]);
  module.stop();
});

test('a disabled address button is not drawn', async () => {
  const noCopy = await started({ copyLink: false });
  assert.deepEqual(idsOf(noCopy.box), ['siteControls']);
  noCopy.module.stop();
  const noSite = await started({ siteControls: false });
  assert.deepEqual(idsOf(noSite.box), ['copyLink']);
  noSite.module.stop();
  const none = await started({ copyLink: false, siteControls: false });
  assert.deepEqual(idsOf(none.box), []);
  none.module.stop();
});

test('address buttons write nothing to storage', async () => {
  const { module, box, tabs, clipboard, touched } = await started();
  const [copy] = buttonsOf(box);
  assert.ok(copy);
  copy.dispatch('click');
  await settle();
  assert.deepEqual(clipboard.written, [URL]);
  tabs.emit(2, { url: 'https://other.example/' });
  tabs.activateTab(2);
  await settle();
  module.stop();
  assert.deepEqual(touched, []);
});
