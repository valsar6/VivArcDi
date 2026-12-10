import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, withAddressInTabBar } from './addressActions.js';
import { INFO, PANEL, closePanel, openPanel } from './addressEdit.js';
import { hoverNarrowBar, inPlacement, scrollColumn, settle, withLongList } from './addressPopups.js';
import { withPinnedFixture } from './siteControls.js';

const facts = (driver: Driver): Promise<unknown> => driver.evaluate(`(() => {
  const q = (css) => document.querySelector(css);
  const rect = (n) => n ? (({left, top, right, bottom, width, height}) => ({left, top, right, bottom, width, height}))(n.getBoundingClientRect()) : null;
  const style = (n) => n ? ((s) => ({position: s.position, left: s.left, top: s.top, width: s.width, zoom: s.zoom, overflow: s.overflow, overflowY: s.overflowY}))(getComputedStyle(n)) : null;
  const field = q(${quoteForJavaScriptSource(TAB_BAR_FIELD)});
  const infos = [...document.querySelectorAll(${quoteForJavaScriptSource(INFO)})];
  const info = infos[0] ?? null;
  const point = info ? (() => { const r = info.getBoundingClientRect(); const x = r.left + r.width / 2, y = r.top + r.height / 2; const hit = document.elementFromPoint(x, y); return { x, y, hit: hit ? hit.tagName.toLowerCase() + '.' + String(hit.className) : null }; })() : null;
  return {
    innerWidth, clientWidth: document.documentElement.clientWidth, dpr: devicePixelRatio,
    visual: window.visualViewport ? { scale: visualViewport.scale, offsetLeft: visualViewport.offsetLeft, width: visualViewport.width } : null,
    fieldInline: field ? field.getAttribute('style') : null, fieldStyle: style(field), fieldRect: rect(field),
    fieldParent: field ? field.offsetParent ? field.offsetParent.id || field.offsetParent.className : '(none=fixed)' : null,
    toolbar: rect(q(${quoteForJavaScriptSource(driver.selector('addressToolbar'))})),
    toolbarInline: q(${quoteForJavaScriptSource(driver.selector('addressToolbar'))})?.getAttribute('style') ?? null,
    tabsContainer: { rect: rect(q('#tabs-container')), scrollTop: q('#tabs-container').scrollTop, scrollLeft: q('#tabs-container').scrollLeft, style: style(q('#tabs-container')) },
    strip: rect(q(${quoteForJavaScriptSource(driver.selector('tabStrip'))})),
    panel: rect(q(${quoteForJavaScriptSource(PANEL)})), panelStyle: style(q(${quoteForJavaScriptSource(PANEL)})),
    infoCount: infos.length, infos: infos.map(rect), infoPoint: point,
  };
})()`);

async function capture(driver: Driver, label: string): Promise<unknown> {
  await openPanel(driver);
  await settle(driver);
  const open = await facts(driver);
  let clickError = '';
  try { await driver.click(INFO); } catch (error) { clickError = error instanceof Error ? error.message : String(error); }
  const clicked = await facts(driver);
  await closePanel(driver).catch(() => undefined);
  await driver.press('Escape').catch(() => undefined);
  return { label, open, clickError, clicked };
}

const scenario: Scenario = {
  name: 'probe 519 capture',
  spec: '519',
  run: async (driver) => {
    const out: unknown[] = [];
    await withAddressInTabBar(driver, async () => {
      await withPinnedFixture(driver, async () => {
        await inPlacement(driver, 'right', async () => { out.push(await capture(driver, 'right pinned')); });
      });
    });
    await withLongList(driver, async () => {
      await withAddressInTabBar(driver, async () => {
        await withPinnedFixture(driver, async () => {
          await inPlacement(driver, 'right', async () => {
            await scrollColumn(driver, 30); await hoverNarrowBar(driver); await settle(driver);
            out.push(await capture(driver, 'right pinned scrolled'));
          });
        });
      });
    });
    throw new Error(`PROBE519 ${JSON.stringify(out)}`);
  },
};

export default scenario;
