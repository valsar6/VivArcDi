import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { INFO, PANEL, closePanel, openPanel } from './addressEdit.js';
import { hoverNarrowBar, inPlacement, settle, waitStill } from './addressPopups.js';
import { withPinnedFixture } from './siteControls.js';
import { KINDS, afterOpen, atPosition, closeWindow, openWindow } from './popupWindows.js';
import type { Kind } from './popupWindows.js';

import aWave from './a-wave-keeps-the-address-field-of-the-tab-bar.live.js';
import aWrittenList from './a-written-toolbar-list-shows-without-a-reload.live.js';
import aTopBar from './a-top-tab-bar-keeps-its-tabs.live.js';
import addressButtonsSurvive from './address-buttons-survive-a-toolbar-rebuild.live.js';
import addressEditStill from './address-edit-popup-keeps-the-sidebar-still.live.js';
import addressEditPlaced from './address-edit-popup-is-placed-for-the-right-compact-and-bottom-bars.live.js';
import addressEditResized from './address-edit-popup-follows-a-resized-browser-window.live.js';
import bookmarkPopup from './bookmark-popup-floats-above-the-page.live.js';
import nothingLeft from './nothing-is-left-over-after-a-popup-closes.live.js';
import siteInfoStill from './site-info-popup-keeps-the-sidebar-still.live.js';
import popupFollows from './popup-follows-its-button-while-the-list-scrolls.live.js';
import popupCloses from './popup-window-closes-and-leaves-browser-as-it-was.live.js';

const PREVIOUS: Scenario[] = [aTopBar, aWave, aWrittenList, addressButtonsSurvive, addressEditStill, addressEditPlaced, addressEditResized, bookmarkPopup, nothingLeft, siteInfoStill, popupFollows, popupCloses, await import('./popup-window-follows-a-resized-browser-window.live.js').then((m) => m.default)];

const facts = (driver: Driver): Promise<Record<string, unknown>> => driver.evaluate(`(() => {
  const rect = (n) => n ? (({left, top, right, bottom, width, height}) => ({left, top, right, bottom, width, height}))(n.getBoundingClientRect()) : null;
  const look = (n) => n ? ((s) => ({position: s.position, left: s.left, top: s.top, width: s.width}))(getComputedStyle(n)) : null;
  const info = document.querySelector(${quoteForJavaScriptSource(INFO)});
  const point = info ? (() => { const r = info.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const hit = document.elementFromPoint(x, y); return { x: Math.round(x), y: Math.round(y), hit: hit ? hit.tagName.toLowerCase() : null }; })() : null;
  const fields = [...document.querySelectorAll('.UrlBar-AddressField')].slice(0, 3).map((n) => ({ rect: rect(n), look: look(n), inline: n.getAttribute('style'), inTabBar: n.closest('.toolbar-tabbar-before, .toolbar-tabbar-after') !== null, inMainBar: n.closest('.toolbar-mainbar') !== null }));
  const tabs = document.querySelector('#tabs-container');
  return {
    innerWidth, clientWidth: document.documentElement.clientWidth,
    fieldInline: document.querySelector(${quoteForJavaScriptSource(TAB_BAR_FIELD)} + ' .UrlBar-AddressField')?.getAttribute('style') ?? null,
    fieldLook: look(document.querySelector(${quoteForJavaScriptSource(TAB_BAR_FIELD)} + ' .UrlBar-AddressField')),
    fieldRect: rect(document.querySelector(${quoteForJavaScriptSource(TAB_BAR_FIELD)} + ' .UrlBar-AddressField')),
    fields, infoCount: document.querySelectorAll(${quoteForJavaScriptSource(INFO)}).length, infoRect: rect(info), point,
    panel: rect(document.querySelector(${quoteForJavaScriptSource(PANEL)})),
    tabsScroll: tabs ? { top: tabs.scrollTop, left: tabs.scrollLeft } : null,
    toolbarRect: rect(document.querySelector(${quoteForJavaScriptSource(driver.selector('addressToolbar'))})),
    toolbarInline: document.querySelector(${quoteForJavaScriptSource(driver.selector('addressToolbar'))})?.getAttribute('style') ?? null,
  };
})()`);

async function site(driver: Driver, label: string): Promise<unknown> {
  await hoverNarrowBar(driver);
  await waitStill(driver, TAB_BAR_FIELD);
  await openPanel(driver);
  await settle(driver);
  const open = await facts(driver);
  let clickError = '';
  try {
    await driver.click(INFO);
  } catch (error) {
    clickError = error instanceof Error ? error.message : String(error);
  }
  const after = await facts(driver);
  await closePanel(driver).catch(() => undefined);
  await driver.press('Escape').catch(() => undefined);
  return { label, open, clickError, after };
}

async function checkKind(driver: Driver, label: string, kind: Kind): Promise<unknown> {
  if (kind === 'site') {
    return site(driver, label);
  }
  try {
    await openWindow(driver, kind);
    await afterOpen(driver);
    return { label, extension: await facts(driver) };
  } finally {
    await closeWindow(driver, kind).catch(() => undefined);
  }
}

async function replay(driver: Driver): Promise<unknown[]> {
  const out: unknown[] = [];
  await withAddressInTabBar(driver, async () => {
    await withPinnedFixture(driver, async () => {
      for (const placement of ['right', 'compact'] as const) {
        for (const kind of KINDS) {
          await inPlacement(driver, placement, async () => {
            out.push(await checkKind(driver, `${placement} ${kind}`, kind));
          });
        }
      }
      for (const kind of KINDS) {
        await atPosition(driver, 'bottom', async () => {
          out.push(await checkKind(driver, `bottom ${kind}`, kind));
        });
      }
    });
  });
  return out;
}

const scenario: Scenario = {
  name: 'probe 519 capture',
  spec: '519',
  run: async (driver) => {
    const report: unknown[] = [];
    for (const previous of PREVIOUS) {
      try {
        await driver.reset();
        await previous.run(driver);
        report.push({ scenario: previous.name, ok: true });
      } catch (error) {
        report.push({ scenario: previous.name, ok: false, error: error instanceof Error ? error.message : String(error) });
      }
    }
    try {
      await driver.reset();
      report.push({ replay: await replay(driver) });
    } catch (error) {
      report.push({ replayError: error instanceof Error ? error.message : String(error) });
      report.push({ state: await facts(driver).catch(() => null) });
    }
    throw new Error(`PROBE519 ${JSON.stringify(report)}`);
  },
};

export default scenario;
