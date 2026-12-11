/* global chrome, document, getComputedStyle, navigator, setTimeout */
/*
 * Spec 105 probe: which parts of the sidebar stay fixed and which scroll, in every wave.
 * Run with `npm run live -- --probe specs/105-fixed-sidebar-ends/probe.js` (see design.md, Probe).
 * It waits for the tab bar, opens 40 blank tabs, chooses each wave through the toolbar waves service,
 * scrolls the column and reads boxes; with PREVIEW it also tries the sticky rules of the design on a
 * temporary style element. It writes no storage, bookmark or preference itself; the Favorites tiles
 * come from the temporary scenario step of the design. One evaluation must end within the 30 s of CDP,
 * so the probe starts no new wave after BUDGET_MS and marks the rest skipped.
 */
const STARTED = Date.now();
const WAVES = ['still-water', 'ripple', 'swell', 'breaking-wave'];
const PREVIEW = true;
const MANY_TABS = 40;
const READY_MS = 10000;
const BUDGET_MS = 24000;
const SCROLL_SETTLE_MS = 150;
const WAVE_SETTLE_MS = 600;
const WAIT_MS = 3000;
const TOLERANCE = 1;
const COLUMN = '#tabs-container';
const PARTS = {
  topBar: '.toolbar-tabbar-before',
  address: '.toolbar-tabbar-before .UrlBar-AddressField',
  topHost: '[data-vivarcdi-anchor="top"]',
  listHost: '[data-vivarcdi-anchor]:not([data-vivarcdi-anchor="top"])',
  tiles: '[data-vivarcdi-tiles]',
  tile: '[data-vivarcdi-tiles] [data-vivarcdi-tile]',
  bottomBar: '.toolbar-tabbar-after',
  footer: ':is([data-vivarcdi-library-footer], [data-vivarcdi-archive-footer])',
  library: ':is([data-vivarcdi-library-footer], [data-vivarcdi-archive-footer]) button',
};
const TARGETS = ['address', 'tile', 'library'];
const PREVIEW_CSS = `
#tabs-container .toolbar-tabbar-before { position: sticky; top: 0; z-index: 3; background-color: var(--vivarcdi-space, transparent); }
#tabs-container .toolbar-tabbar-after { position: sticky; bottom: var(--probe-footer, 0px); z-index: 2; margin-block-start: auto; background-color: var(--vivarcdi-space, transparent); }
#tabs-container :is([data-vivarcdi-library-footer], [data-vivarcdi-archive-footer]) { z-index: 2; }
#tabs-container::-webkit-scrollbar-track { margin-block: var(--probe-top, 0px) var(--probe-bottom, 0px); }`;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const query = (css) => document.querySelector(css);
const overBudget = () => Date.now() - STARTED > BUDGET_MS;
const box = (element) => {
  if (!element) return null;
  const { top, bottom, left, width, height } = element.getBoundingClientRect();
  return { top: Math.round(top), bottom: Math.round(bottom), left: Math.round(left), width: Math.round(width), height: Math.round(height) };
};
const style = (element) => {
  if (!element) return null;
  const s = getComputedStyle(element);
  return { position: s.position, top: s.top, bottom: s.bottom, zIndex: s.zIndex, background: s.backgroundColor, appRegion: s.getPropertyValue('-webkit-app-region') || s.getPropertyValue('app-region') };
};
const chain = (element) => {
  const names = [];
  for (let node = element?.parentElement; node && node !== document.body; node = node.parentElement) {
    names.push(node.id ? `#${node.id}` : node.getAttributeNames().find((name) => name.startsWith('data-vivarcdi')) ?? String(node.className).split(' ')[0]);
    if (node.id === 'tabs-container') break;
  }
  return names;
};
const scrollers = () => [...document.querySelectorAll('#tabs-tabbar-container *')]
  .filter((element) => /auto|scroll/.test(getComputedStyle(element).overflowY) && element.scrollHeight > element.clientHeight + TOLERANCE)
  .map((element) => element.id || String(element.className).split(' ')[0]);
const hit = (name) => {
  const element = query(PARTS[name]);
  const rect = element?.getBoundingClientRect();
  if (!rect || rect.width === 0) return 'absent';
  const found = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
  return found && (element === found || element.contains(found)) ? 'own' : `covered by ${found?.className || found?.tagName}`;
};
const snapshot = () => Object.fromEntries(Object.entries(PARTS).map(([name, css]) => [name, box(query(css))]));
async function waitFor(test, waitMs = WAIT_MS) {
  const end = Date.now() + waitMs;
  while (!test()) {
    if (Date.now() > end) return false;
    await sleep(50);
  }
  return true;
}

async function measure(label) {
  const column = query(COLUMN);
  if (!column) return { label, error: 'no #tabs-container' };
  column.scrollTop = 0;
  await sleep(SCROLL_SETTLE_MS);
  const start = snapshot();
  const room = column.scrollHeight - column.clientHeight;
  const positions = {};
  for (const [name, offset] of [['middle', Math.round(room / 2)], ['end', room]]) {
    column.scrollTop = offset;
    await sleep(SCROLL_SETTLE_MS);
    const now = snapshot();
    positions[name] = {
      scrollTop: Math.round(column.scrollTop),
      moved: Object.fromEntries(Object.keys(PARTS).map((part) => [part, start[part] && now[part] ? now[part].top - start[part].top : null])),
      hits: Object.fromEntries(TARGETS.map((target) => [target, hit(target)])),
    };
  }
  column.scrollTop = 0;
  const end = positions.end.moved;
  const verdict = Object.fromEntries(Object.keys(PARTS).map((part) => [part, end[part] === null ? 'absent' : Math.abs(end[part]) <= TOLERANCE ? 'fixed' : `scrolls ${end[part]}px`]));
  const columnBox = box(column);
  const lowest = Math.max(start.bottomBar?.bottom ?? -Infinity, start.footer?.bottom ?? -Infinity);
  return {
    label,
    wave: document.body.getAttribute('data-vivarcdi-wave'),
    compactForm: document.body.hasAttribute('data-vivarcdi-wave-compact'),
    browser: query('#browser').className.split(' ').filter((name) => /^tabs-|auto-hide/.test(name)),
    column: { ...columnBox, scrollHeight: column.scrollHeight, clientHeight: column.clientHeight, room },
    scrollers: scrollers(),
    verdict,
    tileCount: document.querySelectorAll(PARTS.tile).length,
    gapBelowBottom: Number.isFinite(lowest) ? columnBox.bottom - lowest : null,
    parents: { topBar: chain(query(PARTS.topBar)), tiles: chain(query(PARTS.tiles)), footer: chain(query(PARTS.footer)) },
    styles: Object.fromEntries(['topBar', 'topHost', 'tiles', 'bottomBar', 'footer', 'library'].map((part) => [part, style(query(PARTS[part]))])),
    trackStyle: (() => { const s = getComputedStyle(column, '::-webkit-scrollbar-track'); return { marginTop: s.marginTop, marginBottom: s.marginBottom }; })(),
    properties: Object.fromEntries(['--vivarcdi-fixed-top-bar', '--vivarcdi-fixed-top-end', '--vivarcdi-fixed-footer', '--vivarcdi-fixed-bottom-end', '--colorTabBar', '--vivarcdi-space'].map((name) => [name, getComputedStyle(column).getPropertyValue(name).trim()])),
    start,
    positions,
  };
}

async function withPreview(read) {
  const column = query(COLUMN);
  if (!column) return { error: 'no #tabs-container' };
  const sheet = document.createElement('style');
  sheet.textContent = PREVIEW_CSS;
  const footer = query(PARTS.footer);
  const inFlow = footer && getComputedStyle(footer).position !== 'absolute';
  const top = (query(PARTS.topBar)?.offsetHeight ?? 0) + (query(PARTS.topHost)?.offsetHeight ?? 0);
  const footerHeight = inFlow ? footer.offsetHeight : 0;
  const overflows = column.scrollHeight > column.clientHeight + TOLERANCE;
  const bottom = overflows ? (query(PARTS.bottomBar)?.offsetHeight ?? 0) + footerHeight : 0;
  column.style.setProperty('--probe-footer', `${footerHeight}px`);
  column.style.setProperty('--probe-top', `${top}px`);
  column.style.setProperty('--probe-bottom', `${bottom}px`);
  document.head.append(sheet);
  try {
    return await read();
  } finally {
    sheet.remove();
    ['--probe-footer', '--probe-top', '--probe-bottom'].forEach((name) => column.style.removeProperty(name));
  }
}

async function measureWave(wave, service, list) {
  if (overBudget()) return { skipped: `over the probe budget of ${BUDGET_MS} ms` };
  if (wave !== null) {
    await service.choose(wave, { confirmed: true });
    await waitFor(() => document.body.getAttribute('data-vivarcdi-wave') === wave);
    await sleep(WAVE_SETTLE_MS);
  }
  const result = { as: await measure(`${wave ?? 'start'} ${list}`) };
  if (PREVIEW) result.preview = await withPreview(() => measure(`${wave ?? 'start'} ${list} preview`));
  return result;
}

async function run() {
  const ready = await waitFor(() => query(COLUMN) && globalThis[Symbol.for('vivarcdi.waves')], READY_MS);
  const service = globalThis[Symbol.for('vivarcdi.waves')];
  const results = { vivaldi: navigator.userAgent, readyMs: Date.now() - STARTED };
  if (!ready) return { ...results, error: `no ${COLUMN} or no toolbar waves service after ${READY_MS} ms` };
  await sleep(WAVE_SETTLE_MS);
  const original = document.body.getAttribute('data-vivarcdi-wave');
  results.start = await measureWave(null, service, 'short');
  const created = [];
  try {
    for (let index = 0; index < MANY_TABS; index += 1) {
      created.push((await chrome.tabs.create({ url: `about:blank#probe-${index}`, active: false })).id);
    }
    await sleep(WAVE_SETTLE_MS);
    for (const wave of WAVES) {
      results[wave] = await measureWave(wave, service, 'long');
    }
  } finally {
    if (original) await service.choose(original, { confirmed: true }).catch(() => undefined);
    await chrome.tabs.remove(created).catch(() => undefined);
  }
  results.elapsedMs = Date.now() - STARTED;
  return results;
}

globalThis.vivarcdiResult = await run();
