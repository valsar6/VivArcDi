import { mkdirSync, writeFileSync } from 'node:fs';
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { TAB_BAR_FIELD, navigate, withAddressInTabBar } from './addressActions.js';
import { PANEL, closePanel, openPanel, typeText } from './addressEdit.js';
import { openTranslatePage, startTranslatePage } from './translatePage.js';
import { DARK_THEME, LIGHT_THEME, setTheme, withThemeCatalog } from './vivaldiSkin.js';

const OUT = 'build/live/screenshots';
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

const TREE = `(() => {
  const round = (value) => Math.round(value * 10) / 10;
  const KEYS = ['display', 'position', 'backgroundColor', 'color', 'borderTopWidth', 'borderTopColor', 'borderRadius', 'boxShadow', 'overflowX', 'overflowY', 'zIndex', 'transform', 'padding', 'margin', 'height', 'minHeight', 'maxHeight', 'flex', 'visibility', 'opacity', 'top', 'left', 'fontSize', 'lineHeight', 'positionAnchor', 'clipPath', 'contain', 'backdropFilter'];
  const PLAIN = { boxShadow: 'none', borderTopWidth: '0px', transform: 'none', zIndex: 'auto', visibility: 'visible', opacity: '1', padding: '0px', margin: '0px', overflowX: 'visible', overflowY: 'visible', backgroundColor: 'rgba(0, 0, 0, 0)', borderRadius: '0px', positionAnchor: 'none', clipPath: 'none', contain: 'none', backdropFilter: 'none', minHeight: '0px', maxHeight: 'none', flex: '0 1 auto' };
  const read = (node, depth) => {
    const style = getComputedStyle(node);
    const box = node.getBoundingClientRect();
    const css = Object.fromEntries(KEYS.map((key) => [key, style[key]]).filter(([key, value]) => PLAIN[key] !== value && value !== undefined));
    const kids = [...node.children];
    return {
      tag: node.tagName.toLowerCase(), cls: String(node.getAttribute('class') ?? ''), inline: node.getAttribute('style') ?? '',
      title: node.getAttribute('title') ?? undefined, data: Object.keys(node.dataset ?? {}).join(' '),
      box: [round(box.left), round(box.top), round(box.width), round(box.height)], css,
      text: kids.length === 0 ? (node.textContent ?? '').slice(0, 60) : undefined,
      kids: depth === 0 ? kids.length : kids.slice(0, 6).map((kid) => read(kid, depth - 1)),
    };
  };
  const field = document.querySelector(${quoteForJavaScriptSource(TAB_BAR_FIELD)});
  return field ? read(field, 7) : null;
})()`;

const RECTS = `(() => {
  const rect = (css) => { const node = document.querySelector(css); if (!node) return null; const b = node.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map((v) => Math.round(v * 10) / 10); };
  const strip = document.querySelector('.tab-strip');
  return { window: [innerWidth, innerHeight], tabs: rect('#tabs-container'), toolbar: rect('.toolbar-tabbar-before'), strip: rect('.tab-strip'), scroll: strip?.scrollTop, field: rect(${quoteForJavaScriptSource(TAB_BAR_FIELD)}),
    inside: rect(${quoteForJavaScriptSource(`${TAB_BAR_FIELD} > .toolbar-insideinput`)}), input: rect(${quoteForJavaScriptSource(`${TAB_BAR_FIELD} input.UrlBar-UrlField`)}),
    list: rect('.OmniDropdown'), collection: rect('.OmniDropdown-Collection'),
    listScroll: (() => { const n = document.querySelector('.OmniDropdown-Collection'); return n ? [n.clientHeight, n.scrollHeight] : null; })(),
    toolbarStyle: document.querySelector('.toolbar-tabbar-before')?.getAttribute('style') };
})()`;

const BADGE = `(() => {
  const node = document.querySelector(${quoteForJavaScriptSource(`${TAB_BAR_FIELD} .SiteInfoButton`)});
  const field = document.querySelector(${quoteForJavaScriptSource(TAB_BAR_FIELD)});
  const button = node?.querySelector('button');
  const styleOf = (element) => { if (!element) return null; const s = getComputedStyle(element); const b = element.getBoundingClientRect(); return [s.visibility, s.display, s.width, b.width, b.height, s.color]; };
  const items = [...(field?.querySelectorAll('.toolbar-insideinput > *') ?? [])].map((item) => [item.getAttribute('class'), Math.round(item.getBoundingClientRect().width)]);
  return { html: node?.outerHTML.replace(/ d="[^"]*"/g, '').slice(0, 900), node: styleOf(node), button: styleOf(button), items, fieldClass: field?.getAttribute('class'), barClass: field?.closest('.UrlBar')?.getAttribute('class') };
})()`;

const WATER = `url("data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="140" height="24" viewBox="0 0 140 24"><path d="M0 7q35 -14 70 0t70 0V24H0Z"/></svg>')}")`;
const FIELD = `#browser .toolbar-tabbar-before [data-name="AddressField"]${PANEL}`;
const SHARED = `
  ${FIELD} { border-radius: 32px !important; box-sizing: border-box !important; }
  ${FIELD} > .toolbar-insideinput { height: 62px !important; align-items: center !important; }
  ${FIELD} input.UrlBar-UrlField { height: 62px !important; font-size: 16px !important; }
  ${FIELD} [data-vivarcdi-address-actions], ${FIELD} [data-vivarcdi-address-edit-info] { top: 20px !important; }
  ${FIELD} .OmniDropdown { background: transparent !important; border: 0 !important; box-shadow: none !important; border-radius: 0 !important; }
`;
const TIDE = (css: string, z: string): string => `
  ${css}::before, ${css}::after { content: ''; position: absolute; left: 0; right: 0; bottom: 0; height: 24px; pointer-events: none; z-index: ${z}; background: var(--colorHighlightBg); border-radius: 0 0 31px 31px; mask: ${WATER} 0 0 / 140px 24px repeat-x; }
  ${css}::before { opacity: .12; }
  ${css}::after { opacity: .2; mask-position: -35px 9px; }
`;
const VARIANTS: Record<string, string> = {
  grown: `${SHARED}
    ${FIELD} { height: auto !important; min-height: 62px !important; max-height: none !important; flex-wrap: wrap !important; align-items: flex-start !important; overflow: visible !important; }
    ${FIELD} .OmniDropdown { position: relative !important; inset: auto !important; top: auto !important; left: auto !important; flex: 0 0 100% !important; width: 100% !important; order: 9 !important; transform: none !important; margin: 0 !important; padding-bottom: 32px !important; }
    ${TIDE(FIELD, '0')}`,
  hung: `${SHARED}
    ${FIELD} { height: 62px !important; min-height: 62px !important; max-height: 62px !important; }
    ${FIELD}:has(.OmniDropdown) { border-radius: 32px 32px 0 0 !important; }
    ${FIELD} .OmniDropdown { top: 61px !important; left: -1px !important; right: -1px !important; width: auto !important; background: var(--colorBg) !important; border-radius: 0 0 32px 32px !important; padding-bottom: 32px !important; }
    ${TIDE(`${FIELD} .OmniDropdown`, '0')} ${TIDE(`${FIELD}:not(:has(.OmniDropdown))`, '0')}`,
};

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
    const states = async (label: string): Promise<unknown> => {
      const reading: Record<string, unknown> = {};
      reading['before'] = await driver.evaluate(RECTS);
      await openPanel(driver);
      await pause(500);
      reading['open'] = await driver.evaluate(RECTS);
      reading['openTree'] = await driver.evaluate(TREE);
      await shot(`${label}-open`);
      await typeText(driver, 'vivaldi');
      await pause(1500);
      reading['typed'] = await driver.evaluate(RECTS);
      reading['typedTree'] = await driver.evaluate(TREE);
      await shot(`${label}-typed`);
      await closePanel(driver);
      reading['after'] = await driver.evaluate(RECTS);
      return reading;
    };
    const page = await startTranslatePage();
    try {
      await withAddressInTabBar(driver, async () => {
        for (const [label, url] of [['blank', ''], ['http', 'http://example.com/'], ['https', 'https://example.com/'], ['expired', 'https://expired.badssl.com/'], ['start', 'chrome://vivaldi-webui/startpage']] as const) {
          await attempt(`badge-${label}`, async () => {
            if (url !== '') {
              await navigate(driver, url);
              await pause(2500);
            }
            const rest = await driver.evaluate(BADGE);
            await openPanel(driver);
            const open = await driver.evaluate(BADGE);
            await shot(`badge-${label}`);
            await closePanel(driver);
            return { rest, open };
          });
        }
        await openTranslatePage(driver, page.url);
        await withThemeCatalog(driver, async () => {
          await setTheme(driver, LIGHT_THEME);
          await pause(700);
          await attempt('plain', () => states('plain'));
          for (const theme of [LIGHT_THEME, DARK_THEME]) {
            await setTheme(driver, theme);
            await pause(700);
            for (const [name, css] of Object.entries(VARIANTS)) {
              await wear(driver, css);
              await attempt(`${name}-${theme}`, () => states(`${name}-${theme}`));
              await closePanel(driver);
            }
            await wear(driver, '');
          }
        });
      });
    } finally {
      await driver.evaluate(`document.getElementById('probe-082')?.remove()`).catch(() => undefined);
      await page.close();
    }
    writeFileSync('build/live/probe-082.json', JSON.stringify(result, null, 1));
    throw new Error(`PROBE082 ${JSON.stringify(result).slice(0, 60000)}`);
  },
};

export default scenario;
