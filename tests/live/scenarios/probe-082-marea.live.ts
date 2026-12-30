import { mkdirSync, writeFileSync } from 'node:fs';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, navigate, withAddressInTabBar } from './addressActions.js';
import { PANEL, closePanel, gridHits, openPanel, openPanelByFocus, typeText } from './addressEdit.js';
import { inPlacement, movedRects, sidebarRects } from './addressPopups.js';
import { dragBarTo, keepingBarWidth } from './compactBar.js';
import { BLANK_PAGE } from './fixturePages.js';
import { atPosition, readBounds, writeBounds } from './popupWindows.js';
import { openTranslatePage, startTranslatePage } from './translatePage.js';
import { DARK_THEME, LIGHT_THEME, setTheme, withThemeCatalog } from './vivaldiSkin.js';

const BLUR_ALL = 'document.activeElement?.blur()';
const SELECT = `document.querySelector(${quoteForJavaScriptSource(`${TAB_BAR_FIELD} input.UrlBar-UrlField`)})?.select()`;
const OUT = 'build/live/screenshots';
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const RECTS = `(() => {
  const rect = (css) => { const node = document.querySelector(css); if (!node) return null; const b = node.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((v) => Math.round(v * 10) / 10); };
  const strip = document.querySelector('.tab-strip');
  return { window: [innerWidth, innerHeight], tabs: rect('#tabs-container'), toolbar: rect('.toolbar-tabbar-before'), strip: rect('.tab-strip'), scroll: strip?.scrollTop, field: rect(${quoteForJavaScriptSource(TAB_BAR_FIELD)}),
    inside: rect(${quoteForJavaScriptSource(`${TAB_BAR_FIELD} > .toolbar-insideinput`)}), input: rect(${quoteForJavaScriptSource(`${TAB_BAR_FIELD} input.UrlBar-UrlField`)}),
    list: rect('.OmniDropdown'), collection: rect('.OmniDropdown-Collection'),
    listScroll: (() => { const n = document.querySelector('.OmniDropdown-Collection'); return n ? [n.clientHeight, n.scrollHeight] : null; })(),
    toolbarStyle: document.querySelector('.toolbar-tabbar-before')?.getAttribute('style') };
})()`;

const WATER = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="140" height="24" viewBox="0 0 140 24"><path d="M0 7q35 -14 70 0t70 0V24H0Z"/></svg>')}")`;
const FIELD = `#browser .toolbar-tabbar-before [data-name="AddressField"]${PANEL}`;
const LENS = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round"><circle cx="7" cy="7" r="4.2"/><path d="M10.2 10.2 14 14"/></svg>')}")`;
const WARNS = `${FIELD}:has(.SiteInfoButton:is(.warning, .insecure))`;
const MAREA = `
  ${FIELD} { height: auto !important; min-height: 62px !important; max-height: none !important; border-radius: 32px !important; box-sizing: border-box !important; padding: 0 !important; align-items: flex-start !important; border: 1px solid var(--colorBorder) !important; }
  ${FIELD} > .toolbar-insideinput { height: 60px !important; align-items: center !important; }
  ${FIELD} input.UrlBar-UrlField { height: 60px !important; font-size: 16px !important; padding: 0 104px 0 48px !important; }
  ${FIELD} [data-vivarcdi-address-actions] { top: 19px !important; right: 46px !important; }
  ${FIELD} [data-vivarcdi-address-edit-info] { top: 19px !important; right: 20px !important; }
  ${FIELD} .OmniDropdown { position: static !important; width: auto !important; padding: 0 10px 32px !important; box-sizing: border-box !important; background: transparent !important; border: 0 !important; box-shadow: none !important; border-radius: 0 !important; max-height: calc(var(--vivarcdi-address-panel-room) - 62px) !important; }
  ${FIELD} .OmniDropdown-Collection { min-height: 0 !important; max-height: none !important; overflow-y: auto !important; }
  ${FIELD}::before, ${FIELD}::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 24px; pointer-events: none; z-index: 0; background: var(--colorHighlightBg); border-radius: 0 0 31px 31px; mask: ${WATER} 0 0 / 140px 24px repeat-x; }
  ${FIELD}::before { opacity: .12; }
  ${FIELD}::after { opacity: .2; mask-position: -35px 9px; }
  ${FIELD} .UrlBar-UrlFieldWrapper::before { content: ''; position: absolute; left: 20px; top: 22px; width: 16px; height: 16px; background: var(--colorFg); mask: ${LENS} center / contain no-repeat; pointer-events: none; z-index: 4; }
  ${WARNS} .UrlBar-UrlFieldWrapper::before { display: none; }
  ${WARNS} .SiteInfoButton { visibility: visible !important; position: absolute !important; left: 17px !important; top: 19px !important; width: 22px !important; }
  ${WARNS} .SiteInfoButton button { visibility: visible !important; }
`;

const FIELD_STATE = `(() => {
  const input = document.querySelector(${quoteForJavaScriptSource(`${TAB_BAR_FIELD} input.UrlBar-UrlField`)});
  return { value: input?.value, start: input?.selectionStart, end: input?.selectionEnd, focused: document.activeElement === input, list: document.querySelector('.OmniDropdown') !== null, panel: document.querySelector(${quoteForJavaScriptSource(PANEL)}) !== null };
})()`;

async function wear(driver: Driver, css: string): Promise<void> {
  await driver.evaluate(`(() => {
    let node = document.getElementById('probe-082');
    if (!node) { node = document.createElement('style'); node.id = 'probe-082'; document.head.append(node); }
    node.textContent = ${quoteForJavaScriptSource(css)};
    return true;
  })()`);
  await pause(400);
}

const scenario: Scenario = {
  name: 'probe 082 marea',
  spec: '082',
  run: async (driver) => {
    mkdirSync(OUT, { recursive: true });
    const result: Record<string, unknown> = {};
    const shot = async (label: string): Promise<void> => writeFileSync(`${OUT}/${label}.png`, await driver.screenshot());
    const attempt = async (label: string, step: () => Promise<unknown>): Promise<void> => {
      try {
        result[label] = await step();
      } catch (error) {
        result[label] = `failed: ${String(error)}`;
      }
    };
    const states = async (label: string, open: (driver: Driver) => Promise<unknown> = openPanel, text = 'blank'): Promise<unknown> => {
      const reading: Record<string, unknown> = {};
      reading['before'] = await driver.evaluate(RECTS);
      const sidebar = await sidebarRects(driver);
      await open(driver);
      await pause(500);
      reading['open'] = await driver.evaluate(RECTS);
      reading['movedOpen'] = movedRects(sidebar, await sidebarRects(driver));
      await shot(`${label}-open`);
      await driver.evaluate(SELECT);
      await typeText(driver, text);
      await pause(1200);
      reading['typed'] = await driver.evaluate(RECTS);
      reading['movedTyped'] = movedRects(sidebar, await sidebarRects(driver));
      reading['grid'] = await gridHits(driver, PANEL);
      reading['state'] = await driver.evaluate(FIELD_STATE);
      await shot(`${label}-typed`);
      await driver.press('Escape');
      await pause(400);
      reading['escaped'] = await driver.evaluate(FIELD_STATE);
      await driver.evaluate('document.activeElement?.blur()');
      await pause(1200);
      reading['later'] = await driver.evaluate(FIELD_STATE);
      reading['after'] = await driver.evaluate(RECTS);
      return reading;
    };
    const page = await startTranslatePage();
    try {
      await keepingBarWidth(driver, () => withAddressInTabBar(driver, async () => {
        for (let row = 1; row <= 14; row++) {
          await navigate(driver, `${BLANK_PAGE}?row=${row}`);
          await pause(250);
        }
        await attempt('selection', async () => {
          const readings: unknown[] = [];
          for (const [way, open] of [['click', openPanel], ['click', openPanel], ['click', openPanel], ['focus', openPanelByFocus], ['focus', openPanelByFocus]] as const) {
            await open(driver);
            await pause(300);
            readings.push([way, await driver.evaluate(FIELD_STATE)]);
            await closePanel(driver);
            await pause(600);
          }
          return readings;
        });
        await attempt('escape', async () => {
          const readings: unknown[] = [];
          for (const select of [true, true, true, false, false, false]) {
            await openPanel(driver);
            if (select) {
              await driver.evaluate(SELECT);
            }
            await typeText(driver, 'blank');
            await pause(800);
            const typed = await driver.evaluate(FIELD_STATE);
            await driver.press('Escape');
            await pause(300);
            const soon = await driver.evaluate(FIELD_STATE);
            await pause(1500);
            readings.push({ select, typed, soon, late: await driver.evaluate(FIELD_STATE) });
            await driver.evaluate(BLUR_ALL);
            await pause(300);
          }
          return readings;
        });
        await withThemeCatalog(driver, async () => {
          await setTheme(driver, LIGHT_THEME);
          await wear(driver, MAREA);
          await attempt('long', () => states('long'));
          const bounds = await readBounds(driver);
          await attempt('short', async () => {
            await writeBounds(driver, { width: 900, height: 400, state: 'normal' });
            await pause(600);
            return states('short');
          });
          await writeBounds(driver, bounds);
          await pause(600);
          await attempt('narrow', async () => {
            await dragBarTo(driver, 190);
            return states('narrow');
          });
          await dragBarTo(driver, 360).catch(() => undefined);
          await attempt('right', () => inPlacement(driver, 'right', async () => { result['right-reading'] = await states('right'); }));
          await attempt('compact', () => inPlacement(driver, 'compact', async () => { result['compact-reading'] = await states('compact'); }));
          await attempt('bottom', () => atPosition(driver, 'bottom', async () => { result['bottom-reading'] = await states('bottom', openPanelByFocus); }));
          await attempt('warning', async () => {
            await openTranslatePage(driver, page.url);
            return states('warning', openPanel, 'x');
          });
          await attempt('insecure', async () => {
            await navigate(driver, 'https://expired.badssl.com/');
            await pause(2500);
            return states('insecure', openPanel, 'x');
          });
          await setTheme(driver, DARK_THEME);
          await pause(700);
          await attempt('dark', () => states('dark'));
        });
      }));
    } finally {
      await driver.evaluate(`document.getElementById('probe-082')?.remove()`).catch(() => undefined);
      await page.close();
    }
    writeFileSync('build/live/probe-082.json', JSON.stringify(result, null, 1));
    throw new Error(`PROBE082 ${JSON.stringify(result).slice(0, 60000)}`);
  },
};

export default scenario;
