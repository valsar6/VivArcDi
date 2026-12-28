import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { Logger } from '../../../src/core/support/Logger.js';
import { AddressIcons } from '../../../src/modules/addressactions/AddressIcons.js';
import { TranslateAction } from '../../../src/modules/addressactions/TranslateAction.js';
import { PANEL_LOGS, PANEL_TEXTS } from '../../../src/modules/addressactions/panel/PanelTexts.js';
import { PointerFakes } from './fakes.js';

const pointers = new PointerFakes();

beforeEach(() => pointers.install());
afterEach(() => pointers.restore());

const TAB = { id: 12, url: 'https://example.com/' } as chrome.tabs.Tab;

class FakeTools {
  public calls: unknown[][] = [];
  public accepts = true;
  public failing = false;

  public canTranslate(): boolean {
    return true;
  }

  public async revertTranslation(tabId: number): Promise<boolean> {
    this.calls.push(['revertTranslation', tabId]);
    if (this.failing) throw new Error('revertTranslation failed');
    return this.accepts;
  }
}

class FakeLogger {
  public errors: unknown[][] = [];

  public error(...message: unknown[]): void {
    this.errors.push(message);
  }

  public handle(): Logger {
    return this as unknown as Logger;
  }
}

class FakeNative {
  public events: string[];

  constructor(events: string[]) {
    this.events = events;
  }

  public dispatchEvent(event: Event): boolean {
    this.events.push(event.type);
    return true;
  }
}

interface Built {
  action: TranslateAction;
  events: string[];
  tools: FakeTools;
  logger: FakeLogger;
  native: FakeNative | null;
}

function built(overrides: {
  tab?: () => chrome.tabs.Tab | undefined;
  translated?: boolean;
  native?: boolean;
  tools?: FakeTools;
  logger?: FakeLogger;
} = {}): Built {
  const events: string[] = [];
  const tools = overrides.tools ?? new FakeTools();
  const logger = overrides.logger ?? new FakeLogger();
  const native = overrides.native === false ? null : new FakeNative(events);
  const translated = overrides.translated ?? false;
  const action = new TranslateAction({
    activeTab: overrides.tab ?? ((): chrome.tabs.Tab => TAB),
    pageTools: tools,
    translated: { has: (): boolean => translated },
    translateButton: (): HTMLElement | null => native as unknown as HTMLElement | null,
    closeAddress: (): void => void events.push('close'),
    logger: logger.handle(),
  });
  return { action, events, tools, logger, native };
}

test('translate in the address bar opens the native dialog', async () => {
  const { action, events, tools } = built();
  assert.equal(action.id, 'translate');
  assert.equal(action.needsAddress, false);
  assert.equal(action.icon, AddressIcons.translate);
  assert.equal(action.label, PANEL_TEXTS.translate);
  assert.equal(action.attributes, undefined);
  await action.run();
  assert.deepEqual(tools.calls, []);
  assert.deepEqual(events, ['close', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
});

test('translate in the address bar shows the original of a translated page', async () => {
  const { action, events, tools } = built({ translated: true });
  assert.equal(action.label, PANEL_TEXTS.showOriginal);
  assert.deepEqual(action.attributes, { 'aria-pressed': 'true' });
  await action.run();
  assert.deepEqual(tools.calls, [['revertTranslation', 12]]);
  assert.deepEqual(events, ['close']);
});

test('translate in the address bar logs a revert that fails without throwing', async () => {
  const tools = new FakeTools();
  tools.failing = true;
  const { action, events, logger } = built({ translated: true, tools });
  await action.run();
  assert.deepEqual(events, ['close']);
  assert.deepEqual(tools.calls, [['revertTranslation', 12]]);
  assert.deepEqual(logger.errors, [[PANEL_LOGS.revertError('revertTranslation failed')]]);
});

test('translate in the address bar does nothing without a tab or a native button', async () => {
  const missing = built({ tab: (): chrome.tabs.Tab | undefined => undefined });
  await missing.action.run();
  assert.deepEqual(missing.events, []);
  assert.deepEqual(missing.tools.calls, []);

  const noId = built({ tab: (): chrome.tabs.Tab => ({ url: TAB.url }) as chrome.tabs.Tab });
  await noId.action.run();
  assert.deepEqual(noId.events, []);
  assert.deepEqual(noId.tools.calls, []);

  const noNative = built({ native: false });
  await noNative.action.run();
  assert.deepEqual(noNative.events, []);
  assert.deepEqual(noNative.tools.calls, []);
});
