import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { BrowserPageTools } from '../../../../src/core/browser/BrowserPageTools.js';
import type { TabUpdateListener } from '../../../../src/core/browser/BrowserTabs.js';
import { PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from '../../../../src/modules/addressactions/panel/PanelTexts.js';
import { TranslatedTabs } from '../../../../src/modules/addressactions/panel/TranslatePageAction.js';
import { button, opened, pageActions, RecordingLogger, settle, TAB } from './pageActionFakes.js';

type Listener = Parameters<BrowserPageTools['onTranslationChanged']>[0];

interface Followed {
  tabs: TranslatedTabs;
  logger: RecordingLogger;
  announce: Listener;
  update: (tabId: number, change: { url?: string }) => void;
  listeners: () => number;
}

function translatedTabs(): Followed {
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

test('translate toggles the translation of the tab', async () => {
  const state = translatedTabs();
  const setup = pageActions({ translated: (id) => state.tabs.has(id) });
  const first = setup.open();
  await settle();
  assert.equal(button(first.slot, 'translate').getAttribute('aria-label'), PANEL_TEXTS.translate);
  button(first.slot, 'translate').click();
  await settle();
  assert.deepEqual(setup.tools.calls, [['translate', TAB.id, 'de', 'it']]);
  assert.deepEqual(setup.events, ['close']);

  state.announce(Number(TAB.id), true);
  const second = setup.open();
  await settle();
  const toggle = button(second.slot, 'translate');
  assert.equal(toggle.getAttribute('aria-label'), PANEL_TEXTS.showOriginal);
  assert.equal(toggle.querySelector('span')?.textContent, PANEL_TEXTS.showOriginal);
  toggle.click();
  await settle();
  assert.deepEqual(setup.tools.calls.at(-1), ['revertTranslation', TAB.id]);
  assert.deepEqual(setup.events, ['close', 'close']);

  state.announce(Number(TAB.id), false);
  setup.tools.source = 'auto';
  const third = setup.open();
  await settle();
  button(third.slot, 'translate').click();
  await settle();
  assert.deepEqual(setup.tools.calls.at(-1), ['translate', TAB.id, 'auto', 'it']);
});

test('a refused translation keeps the panel open and disables the button', async () => {
  const setup = await opened();
  setup.tools.accepts = false;
  button(setup.slot, 'translate').click();
  await settle();
  assert.deepEqual(setup.events, []);
  assert.equal(button(setup.slot, 'translate').getAttribute('aria-disabled'), 'true');
  assert.equal(button(setup.slot, 'translate').getAttribute('title'), PANEL_REASONS.translationRefused);
});

test('a translation call that fails is logged and disables the button', async () => {
  const setup = await opened();
  setup.tools.failing.add('translate');
  button(setup.slot, 'translate').click();
  await settle();
  assert.deepEqual(setup.logger.errors, [[PANEL_LOGS.translationError('translate failed')]]);
  assert.equal(button(setup.slot, 'translate').getAttribute('title'), PANEL_REASONS.translationRefused);
  assert.deepEqual(setup.events, []);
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
