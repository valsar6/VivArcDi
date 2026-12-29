import { afterEach, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { BrowserPageTools } from '../../../../src/core/browser/BrowserPageTools.js';
import type { TabUpdateListener } from '../../../../src/core/browser/BrowserTabs.js';
import { PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { TranslatedTabs } from '../../../../src/modules/addressactions/panel/TranslatePageAction.js';
import { PointerFakes } from '../fakes.js';
import { handle, PanelNode } from './fakes.js';
import { button, opened, pageActions, RecordingLogger, settle, TAB } from './pageActionFakes.js';
import type { RowSetup } from './pageActionFakes.js';

type Listener = Parameters<BrowserPageTools['onTranslationChanged']>[0];

const pointers = new PointerFakes();

beforeEach(() => pointers.install());
afterEach(() => pointers.restore());

function recordPresses(setup: RowSetup): void {
  Object.assign(setup.translate, {
    dispatchEvent: (event: Event): boolean => {
      setup.events.push(event.type);
      return true;
    },
  });
}

interface Followed {
  tabs: TranslatedTabs;
  logger: RecordingLogger;
  announce: Listener;
  update: (tabId: number, change: { url?: string }) => void;
  listeners: () => number;
}

function translatedTabs(onChange?: () => void): Followed {
  const translations = new Set<Listener>();
  const updates = new Set<TabUpdateListener>();
  const logger = new RecordingLogger();
  const tabs = new TranslatedTabs(
    {
      onTranslationChanged: (listener): (() => void) => {
        translations.add(listener);
        return (): void => void translations.delete(listener);
      },
    },
    {
      onUpdated: (listener): (() => void) => {
        updates.add(listener);
        return (): void => void updates.delete(listener);
      },
    },
    logger.handle(),
    onChange,
  );
  tabs.start();
  return {
    tabs,
    logger,
    announce: (tabId, translated, error) => translations.forEach((listener) => listener(tabId, translated, error)),
    update: (tabId, change) => updates.forEach((listener) => listener(tabId, change, TAB)),
    listeners: () => translations.size + updates.size,
  };
}

test('translate opens the native translate dialog', async () => {
  const setup = await opened();
  recordPresses(setup);
  button(setup.slot, 'translate').click();
  await settle();
  assert.deepEqual(setup.tools.calls, []);
  assert.deepEqual(setup.events, ['close', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']);
});

test('show original reverts the translated tab', async () => {
  const state = translatedTabs();
  const setup = pageActions({ translated: (id) => state.tabs.has(id) });
  state.announce(Number(TAB.id), true);
  const first = setup.open();
  await settle();
  const toggle = button(first.slot, 'translate');
  assert.equal(toggle.getAttribute('aria-label'), PANEL_TEXTS.showOriginal);
  assert.equal(toggle.querySelector('span')?.textContent, PANEL_TEXTS.showOriginal);
  toggle.click();
  await settle();
  assert.deepEqual(setup.tools.calls.at(-1), ['revertTranslation', TAB.id]);
  assert.deepEqual(setup.events, ['close']);

  state.announce(Number(TAB.id), false);
  const second = setup.open();
  await settle();
  assert.equal(button(second.slot, 'translate').getAttribute('aria-label'), PANEL_TEXTS.translate);
});

test('a refused revert keeps the panel open and disables the button', async () => {
  const setup = await opened({ translated: () => true });
  setup.tools.accepts = false;
  button(setup.slot, 'translate').click();
  await settle();
  assert.deepEqual(setup.events, []);
  assert.equal(button(setup.slot, 'translate').getAttribute('aria-disabled'), 'true');
  assert.equal(button(setup.slot, 'translate').getAttribute('title'), PANEL_REASONS.revertRefused);
});

test('a revert call that fails is logged and disables the button', async () => {
  const setup = await opened({ translated: () => true });
  setup.tools.failing.add('revertTranslation');
  button(setup.slot, 'translate').click();
  await settle();
  assert.deepEqual(setup.logger.errors, [[PANEL_LOGS.revertError('revertTranslation failed')]]);
  assert.equal(button(setup.slot, 'translate').getAttribute('title'), PANEL_REASONS.revertRefused);
  assert.deepEqual(setup.events, []);
});

test('translate whose button went away is disabled when clicked', async () => {
  let shown: HTMLElement | null = handle(new PanelNode('button'));
  const setup = await opened({ translateButton: (): HTMLElement | null => shown });
  shown = null;
  button(setup.slot, 'translate').click();
  await settle();
  assert.deepEqual(setup.events, []);
  assert.equal(button(setup.slot, 'translate').getAttribute('title'), PANEL_REASONS.noTranslateButton);
  assert.equal(setup.logger.warnings.length, 1);
});

test('translated tabs call the change callback only when the set changes', () => {
  let changes = 0;
  const { tabs, announce, update } = translatedTabs(() => {
    changes += 1;
  });
  announce(1, true);
  assert.equal(changes, 1);
  announce(1, true);
  assert.equal(changes, 1);
  announce(2, true);
  assert.equal(changes, 2);
  announce(2, false);
  assert.equal(changes, 3);
  announce(3, false);
  assert.equal(changes, 3);
  update(1, {});
  assert.equal(changes, 3);
  update(1, { url: 'https://example.org/' });
  assert.equal(changes, 4);
  update(1, { url: 'https://example.org/again' });
  assert.equal(changes, 4);
  announce(4, true, 'network_error');
  assert.equal(changes, 5);
  tabs.stop();
});

test('translated tabs follow the translation events and forget a navigated tab', () => {
  const { tabs, announce, update, logger, listeners } = translatedTabs();
  announce(1, true);
  announce(2, true);
  assert.equal(tabs.has(1), true);
  update(1, {});
  assert.equal(tabs.has(1), true);
  update(1, { url: 'https://example.org/' });
  assert.equal(tabs.has(1), false);
  announce(2, false, 'network_error');
  assert.equal(tabs.has(2), false);
  assert.deepEqual(logger.errors, [[PANEL_LOGS.translationError('network_error')]]);
  tabs.stop();
  assert.equal(listeners(), 0);
});
