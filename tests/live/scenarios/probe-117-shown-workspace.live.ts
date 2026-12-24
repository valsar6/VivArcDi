/* Temporary probe for spec 117 (Q-2, Q-3, Q-5): it measures, it asserts nothing. Never merge it. */
import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { leaveBar } from './addressPopups.js';
import { getPref, NARROW_PREF, setPref, SHOW_NAME_PREF, WIDTH_PREF } from './compactBar.js';
import { keepingToolbars } from './keepToolbars.js';
import { HEADER, selectWorkspace } from './narrowBar.js';
import { openTileMenu } from './tile.js';
import { Toolbars } from './toolbar.js';

const ONE = 'Lab One';
const TWO = 'Lab Two';
const POSITION_PREF = 'vivaldi.tabs.bar.position';
const POLL_MS = 300;
const STEADY_READINGS = 4;
const SETTLE_POLLS = 20;
const CHUNK = 6000;
const MENU_ITEM = '[data-vivarcdi-menu] [role="menuitem"]';

type Ids = Record<string, string>;

interface Hit {
  path: string;
  value: unknown;
}

interface Search {
  ids: Hit[];
  named: Hit[];
}

const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** Waits until the header, the button and the tabs read the same several times in a row. */
async function settled(driver: Driver): Promise<void> {
  let previous = '';
  for (let poll = 0, same = 0; poll < SETTLE_POLLS && same < STEADY_READINGS; poll++) {
    await pause(POLL_MS);
    const now = await driver.evaluate<string>(`chrome.tabs.query({ currentWindow: true }).then((tabs) => JSON.stringify([
      tabs.map((tab) => [tab.id, tab.active, tab.pinned]),
      document.querySelector(${quoteForJavaScriptSource(HEADER)})?.textContent,
      [...document.querySelectorAll(${quoteForJavaScriptSource(driver.selector('workspaceMenuButton'))})].map((button) => [button.textContent, button.getBoundingClientRect().width]),
    ]))`);
    same = now === previous ? same + 1 : 0;
    previous = now;
  }
}

function record(driver: Driver, label: string, value: unknown): void {
  const text = JSON.stringify(value) ?? 'undefined';
  const parts = Math.max(1, Math.ceil(text.length / CHUNK));
  for (let index = 0; index < parts; index++) {
    const note = `117 ${label}${parts > 1 ? ` [${index + 1}/${parts}]` : ''}: ${text.slice(index * CHUNK, (index + 1) * CHUNK)}`;
    driver.note(note);
    console.log(note);
  }
}

async function step(driver: Driver, errors: string[], label: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (error) {
    const message = `${label}: ${error instanceof Error ? error.message : String(error)}`;
    errors.push(message);
    record(driver, `ERROR ${label}`, message);
  }
}

const SNAPSHOT = (driver: Driver): string => `(async () => {
  const visible = (element) => {
    const { width, height } = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return width > 0 && height > 0 && style.display !== 'none' && style.visibility !== 'hidden' && style.opacity !== '0';
  };
  const read = (element) => ({
    text: element.textContent,
    title: element.getAttribute('title'),
    label: element.getAttribute('aria-label'),
    visible: visible(element),
    rect: (({ x, y, width, height }) => [x, y, width, height].map(Math.round))(element.getBoundingClientRect()),
    inside: element.closest('.toolbar, #tabs-tabbar-container, #header, #footer')?.className ?? element.closest('[id]')?.id ?? null,
  });
  const all = (css) => [...document.querySelectorAll(css)].map(read);
  const tabs = await chrome.tabs.query({ currentWindow: true });
  const workspaceOf = (tab) => { try { return JSON.parse(tab.vivExtData || '{}').workspaceId ?? null; } catch { return 'unreadable'; } };
  return {
    names: all(${quoteForJavaScriptSource(driver.selector('workspaceButtonName'))}),
    buttons: all(${quoteForJavaScriptSource(driver.selector('workspaceMenuButton'))}),
    wrappers: all(${quoteForJavaScriptSource(driver.selector('workspaceButton'))}),
    header: document.querySelector(${quoteForJavaScriptSource(HEADER)})?.textContent ?? null,
    activeWorkspace: workspaceOf(tabs.find((tab) => tab.active) ?? {}),
    tabs: tabs.map((tab) => [tab.id, tab.active ? 'active' : '', tab.pinned ? 'pinned' : '', workspaceOf(tab), (tab.url || tab.pendingUrl || '').slice(0, 60)]),
    strip: [...document.querySelectorAll(${quoteForJavaScriptSource(`${driver.selector('tabWrapper')}[data-id]`)})].map((tab) => tab.getAttribute('data-id')),
  };
})()`;

/* Looks everywhere a page can read for a value equal to a workspace id, and for keys naming a workspace. */
const SEARCH = (driver: Driver, ids: Ids): string => `(async () => {
  const ids = new Set(${JSON.stringify(Object.values(ids))});
  const found = { ids: [], named: [] };
  const skip = new Set(['_owner', 'return', 'child', 'sibling', 'alternate', 'stateNode', '_debugOwner', 'ownerDocument', 'parentNode', 'window', 'self', 'top', 'parent', 'frames', 'document', 'globalThis']);
  const walk = (root, path, depth, budget, seen) => {
    if (budget.left-- <= 0) return;
    const key = path.split('.').pop();
    const primitive = root === null || ['string', 'number', 'boolean'].includes(typeof root);
    if (primitive) {
      if (ids.has(String(root)) && found.ids.length < 150) found.ids.push({ path, value: String(root) });
      if (/workspace/i.test(key) && found.named.length < 100) found.named.push({ path, value: typeof root === 'string' ? root.slice(0, 80) : root });
      return;
    }
    if (typeof root !== 'object' || depth <= 0 || seen.has(root) || root instanceof Node || root === window) return;
    seen.add(root);
    if (Array.isArray(root) && root.length > 0 && root.every((entry) => entry && typeof entry === 'object' && 'id' in entry && 'name' in entry && 'icon' in entry)) return;
    const entries = root instanceof Map ? [...root.entries()] : root instanceof Set ? [...root].map((v, i) => [i, v]) : null;
    let names;
    try { names = entries ?? Object.keys(root).map((name) => [name, undefined]); } catch { return; }
    for (const [name, mapped] of names.slice(0, 200)) {
      if (skip.has(name)) continue;
      if (ids.has(String(name)) && /workspace/i.test(path) && found.named.length < 100) found.named.push({ path: path + '{key}', value: String(name) });
      let value;
      try { value = entries ? mapped : root[name]; } catch { continue; }
      walk(value, path + '.' + String(name), depth - 1, budget, seen);
    }
  };
  const search = (value, path, depth = 6, left = 4000) => walk(value, path, depth, { left }, new Set());

  for (const name of Object.getOwnPropertyNames(window).filter((n) => /viv|workspace/i.test(n) && n !== 'vivaldi' && n !== '__probe117')) {
    try { search(window[name], 'window.' + name, 4); } catch {}
  }
  const current = await chrome.windows.getCurrent();
  search(current, 'chrome.windows.getCurrent()');
  for (const field of ['vivExtData', 'extData']) {
    try { if (current[field]) search(JSON.parse(current[field]), 'window.' + field + '(parsed)'); } catch {}
  }
  for (const area of ['local', 'session', 'sync']) {
    try { search(await chrome.storage[area].get(null), 'storage.' + area, 6, 8000); } catch {}
  }
  const elements = [...document.querySelectorAll(${quoteForJavaScriptSource(`${driver.selector('workspaceMenuButton')}, ${driver.selector('workspaceButton')}, ${driver.selector('tabStrip')}, ${driver.selector('tabBar')}`)})];
  const visited = new Set();
  for (const element of elements) {
    const key = Object.keys(element).find((k) => k.startsWith('__reactFiber$') || k.startsWith('__reactInternalInstance$'));
    let fiber = key ? element[key] : null;
    for (let level = 0; fiber && level < 60; level++, fiber = fiber.return) {
      if (visited.has(fiber)) break;
      visited.add(fiber);
      const type = fiber.type;
      const name = typeof type === 'string' ? type : type?.displayName || type?.name || type?.render?.name || 'anon';
      const from = element.tagName.toLowerCase() + '.' + (element.classList[0] ?? '');
      for (const [suffix, node] of [['', fiber], ['(alt)', fiber.alternate]]) {
        if (!node) continue;
        const base = 'fiber<' + from + '>[' + level + ']<' + name + '>' + suffix;
        search(node.memoizedProps, base + '.props', 5, 1500);
        search(node.memoizedState, base + '.state', 6, 1500);
        if (node.stateNode && !(node.stateNode instanceof Node)) search(node.stateNode.state, base + '.instanceState', 5, 1500);
        for (let context = node.dependencies?.firstContext, i = 0; context && i < 10; context = context.next, i++) {
          search(context.memoizedValue, base + '.context' + i, 5, 1500);
        }
      }
    }
  }
  return found;
})()`;

/* Every component state with a workspaceId of its own, found by the property, with the DOM anchor it was read from. */
const COMPONENTS = (driver: Driver): string => `(() => {
  const describe = (element) => element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + [...element.classList].slice(0, 4).map((name) => '.' + name).join('');
  const nameOf = (type) => typeof type === 'string' ? type : type?.displayName || type?.name || type?.render?.name || 'anon';
  const statesOf = (node) => [['memoizedState', node.memoizedState], ['stateNode.state', node.stateNode && !(node.stateNode instanceof Node) ? node.stateNode.state : null]];
  const read = (element, visited) => {
    const found = [];
    const key = Object.keys(element).find((name) => name.startsWith('__reactFiber$') || name.startsWith('__reactInternalInstance$'));
    let fiber = key ? element[key] : null;
    for (let level = 0; fiber && level < 80 && !visited.has(fiber); level++, fiber = fiber.return) {
      visited.add(fiber);
      for (const [alternate, node] of [[false, fiber], [true, fiber.alternate]]) {
        for (const [source, state] of node ? statesOf(node) : []) {
          if (state && typeof state === 'object' && Object.prototype.hasOwnProperty.call(state, 'workspaceId')) {
            found.push({ level, component: nameOf(node.type), alternate, source, value: state.workspaceId ?? null });
          }
        }
      }
    }
    return found;
  };
  const selectors = {
    divLeft: 'div.left',
    tabBar: ${quoteForJavaScriptSource(driver.selector('tabBar'))},
    tabStrip: ${quoteForJavaScriptSource(driver.selector('tabStrip'))},
    workspaceMenuButton: ${quoteForJavaScriptSource(driver.selector('workspaceMenuButton'))},
    workspaceButton: ${quoteForJavaScriptSource(driver.selector('workspaceButton'))},
  };
  const anchors = {};
  for (const [name, css] of Object.entries(selectors)) {
    const elements = [...document.querySelectorAll(css)];
    anchors[name] = { matches: elements.length, readings: elements.slice(0, 3).map((element) => ({ element: describe(element), states: read(element, new Set()) })) };
  }
  const visited = new Set();
  const anywhere = new Map();
  for (const element of document.querySelectorAll('#browser, #browser *')) {
    for (const hit of read(element, visited)) {
      const id = [hit.component, hit.source, hit.alternate, hit.value].join('|');
      const known = anywhere.get(id);
      if (known) known.count++;
      else anywhere.set(id, { ...hit, anchor: describe(element), count: 1 });
    }
  }
  return { anchors, anywhere: [...anywhere.values()].slice(0, 30) };
})()`;

const LISTEN = `(() => {
  window.__probe117 = [];
  vivaldi.prefs.onChanged?.addListener((change) => window.__probe117.push(['pref', change.path, JSON.stringify(change.value)?.slice(0, 120)]));
  chrome.storage.onChanged.addListener((changes, area) => window.__probe117.push(['storage', area, Object.keys(changes).join(',')]));
  return { prefsOnChanged: !!vivaldi.prefs.onChanged, vivaldiApis: Object.keys(vivaldi), windowKeys: Object.getOwnPropertyNames(window).filter((n) => /viv|workspace/i.test(n)) };
})()`;

async function workspaceIds(driver: Driver): Promise<Ids> {
  return driver.evaluate<Ids>(`new Promise((resolve) => vivaldi.prefs.get('vivaldi.workspaces.list', (result) => resolve(
    Object.fromEntries((result.value ?? result ?? []).map((entry) => [entry.name, String(entry.id)])))))`);
}

/** Records the sidebar, the searches and what changed since the previous state. */
async function measure(driver: Driver, label: string, searches: Map<string, Search>): Promise<void> {
  await settled(driver);
  record(driver, `${label} snapshot`, await driver.evaluate(SNAPSHOT(driver)));
  record(driver, `${label} component workspaceId`, await driver.evaluate(COMPONENTS(driver)));
  record(driver, `${label} changes since last state`, await driver.evaluate(`window.__probe117.splice(0).slice(0, 60)`));
  const search = await driver.evaluate<Search>(SEARCH(driver, await workspaceIds(driver)));
  searches.set(label, search);
  record(driver, `${label} id hits`, search.ids);
  record(driver, `${label} workspace keys`, search.named);
}

/** Paths that hold the id of the shown workspace in every state, and none outside the workspaces. */
function candidates(searches: Map<string, Search>, ids: Ids): string[] {
  const expected: Array<[string, string | undefined]> = [
    ['A in Lab One', ids[ONE]], ['B in Lab Two', ids[TWO]], ['D measured', ids[TWO]],
  ];
  const states = expected.filter(([label]) => searches.has(label));
  const [first, ...rest] = states;
  if (first === undefined) return [];
  const has = (label: string, path: string, value: unknown): boolean =>
    searches.get(label)?.ids.some((hit) => hit.path === path && hit.value === value) ?? false;
  return (searches.get(first[0])?.ids ?? [])
    .filter((hit) => hit.value === first[1])
    .map((hit) => hit.path)
    .filter((path) => rest.every(([label, id]) => has(label, path, id)))
    .filter((path) => !has('C outside', path, ids[ONE]) && !has('C outside', path, ids[TWO]));
}

const tabsOf = (workspaceId: string | null): string => `chrome.tabs.query({ currentWindow: true }).then((tabs) => tabs
  .filter((tab) => String(JSON.parse(tab.vivExtData || '{}').workspaceId ?? null) === ${quoteForJavaScriptSource(String(workspaceId))})
  .sort((a, b) => Number(a.active) - Number(b.active))
  .map((tab) => tab.id))`;

const tileOf = (id: number): string => `[data-vivarcdi-tile-source="pinned"] > [data-vivarcdi-tile="${id}"]`;

async function closeByTile(driver: Driver, id: number): Promise<void> {
  await driver.evaluate(`chrome.tabs.update(${id}, { pinned: true })`);
  await driver.waitForElement(tileOf(id));
  await openTileMenu(driver, { row: tileOf(id) });
  await driver.click(MENU_ITEM, 'Close tab');
  await driver.waitFor(`chrome.tabs.query({}).then((tabs) => tabs.every((tab) => tab.id !== ${id}))`);
}

interface Reading {
  names: Array<{ text: string; visible: boolean }>;
  header: string | null;
  activeWorkspace: unknown;
  tabs: unknown[];
  strip: string[];
}

/** Whether the window is in the state of issue 677: the button names Lab Two and the active tab is not in it. */
async function bugState(driver: Driver): Promise<Reading & { reproduced: boolean; activeOutside: boolean; labTwo: string | undefined }> {
  const reading = await driver.evaluate<Reading>(SNAPSHOT(driver));
  const labTwo = (await workspaceIds(driver))[TWO];
  return {
    reproduced: reading.names.some((name) => name.text === TWO) && String(reading.activeWorkspace) !== labTwo,
    activeOutside: reading.activeWorkspace === null,
    labTwo,
    ...reading,
  };
}

/** The state of issue 677: the last tab of Lab Two closed with Close tab in the menu of its tile. */
async function emptyTwo(driver: Driver): Promise<void> {
  await selectWorkspace(driver, null);
  await selectWorkspace(driver, TWO);
  const ids = await workspaceIds(driver);
  const tabs = await driver.evaluate<number[]>(tabsOf(ids[TWO] ?? ''));
  const last = tabs.pop();
  if (last === undefined) throw new Error('Lab Two has no tab to close');
  for (const id of tabs) await driver.evaluate(`chrome.tabs.remove(${id})`);
  await closeByTile(driver, last);
  await settled(driver);
  record(driver, 'D reproduced', await bugState(driver));
}

async function keepingPrefs(driver: Driver, run: () => Promise<void>): Promise<void> {
  const paths = [POSITION_PREF, SHOW_NAME_PREF, NARROW_PREF, WIDTH_PREF];
  const before: Array<string | number | boolean> = [];
  for (const path of paths) before.push(await getPref<string | number | boolean>(driver, path));
  try {
    await run();
  } finally {
    for (const [index, path] of paths.entries()) {
      const value = before[index];
      if (value !== undefined) await setPref(driver, path, value);
    }
    await leaveBar(driver).catch(() => undefined);
  }
}

interface Layout {
  name: string;
  prefs?: Array<[string, string | number | boolean]>;
  wave?: string;
  noButton?: boolean;
}

const LAYOUTS: Layout[] = [
  { name: 'left default', prefs: [[POSITION_PREF, 'left']] },
  { name: 'left show_name off', prefs: [[POSITION_PREF, 'left'], [SHOW_NAME_PREF, false]] },
  { name: 'right', prefs: [[POSITION_PREF, 'right']] },
  { name: 'right show_name off', prefs: [[POSITION_PREF, 'right'], [SHOW_NAME_PREF, false]] },
  { name: 'top', prefs: [[POSITION_PREF, 'top']] },
  { name: 'top show_name off', prefs: [[POSITION_PREF, 'top'], [SHOW_NAME_PREF, false]] },
  { name: 'bottom', prefs: [[POSITION_PREF, 'bottom']] },
  { name: 'compact sidebar (expand on hover)', prefs: [[POSITION_PREF, 'left'], [NARROW_PREF, true]] },
  { name: 'compact sidebar 48px', prefs: [[POSITION_PREF, 'left'], [NARROW_PREF, true], [WIDTH_PREF, 48]] },
  { name: 'wave ripple', wave: 'ripple' },
  { name: 'wave swell', wave: 'swell' },
  { name: 'wave breaking', wave: 'breaking-wave' },
  { name: 'wave breaking compact 48px', wave: 'breaking-wave', prefs: [[NARROW_PREF, true], [WIDTH_PREF, 48]] },
  { name: 'button removed from toolbar lists', noButton: true },
];

async function measureLayout(driver: Driver, state: string, layout: Layout): Promise<void> {
  const toolbars = new Toolbars(driver);
  await toolbars.ready();
  await keepingPrefs(driver, () => keepingToolbars(toolbars, async () => {
    if (layout.wave !== undefined) await toolbars.choose(layout.wave);
    if (layout.noButton === true) {
      const lists = await toolbars.read();
      const without = (list: string[]): string[] => list.filter((name) => name !== 'WorkspaceButton');
      await toolbars.write({ before: without(lists.before), after: without(lists.after) });
    }
    const stored: Record<string, unknown> = {};
    for (const [path, value] of layout.prefs ?? []) await setPref(driver, path, value);
    await leaveBar(driver).catch(() => undefined);
    await settled(driver);
    for (const [path] of layout.prefs ?? []) stored[path] = await getPref<unknown>(driver, path);
    record(driver, `layout ${state} / ${layout.name}`, {
      stored, wave: await toolbars.marker(), lists: await toolbars.read(), ...(await bugState(driver)),
    });
    record(driver, `layout ${state} / ${layout.name} component workspaceId`, await driver.evaluate(COMPONENTS(driver)));
  }));
  await settled(driver);
}

async function reverse(driver: Driver, errors: string[]): Promise<void> {
  const report = async (label: string): Promise<void> => {
    await settled(driver);
    record(driver, `reverse ${label}`, await driver.evaluate(SNAPSHOT(driver)));
  };
  const prepare = async (): Promise<string> => {
    await selectWorkspace(driver, null).catch((error: unknown) => record(driver, 'reverse could not select outside cleanly', String(error)));
    return (await workspaceIds(driver))[TWO] ?? '';
  };
  const inTwo = async (two: string): Promise<number> => {
    const [found] = await driver.evaluate<number[]>(tabsOf(two));
    return found ?? driver.evaluate<number>(`chrome.tabs.create({ url: 'about:blank#117-two', active: false, vivExtData: JSON.stringify({ workspaceId: ${Number(two)} }) }).then((tab) => tab.id)`);
  };
  await step(driver, errors, 'reverse 1', async () => {
    const id = await inTwo(await prepare());
    await driver.evaluate(`chrome.tabs.update(${id}, { active: true })`);
    await report('1 activate a Lab Two tab while outside');
  });
  await step(driver, errors, 'reverse 2', async () => {
    const two = await prepare();
    await driver.evaluate(`(async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      const data = JSON.parse(tab.vivExtData || '{}');
      await chrome.tabs.update(tab.id, { vivExtData: JSON.stringify({ ...data, workspaceId: ${Number(two)} }) });
    })()`);
    await report('2 move the active outside tab into Lab Two');
  });
  await step(driver, errors, 'reverse 3', async () => {
    await inTwo(await prepare());
    const outside = await driver.evaluate<number[]>(tabsOf(null));
    record(driver, 'reverse 3 outside tabs', outside);
    for (const id of outside) await driver.evaluate(`chrome.tabs.remove(${id})`);
    await report('3 remove every outside tab through chrome.tabs');
  });
  await step(driver, errors, 'reverse 4', async () => {
    await inTwo(await prepare());
    const outside = await driver.evaluate<number[]>(tabsOf(null));
    const last = outside.pop() ?? (await driver.evaluate<number>(`chrome.tabs.create({ url: 'about:blank#117-outside' }).then((tab) => tab.id)`));
    for (const id of outside) await driver.evaluate(`chrome.tabs.remove(${id})`);
    await closeByTile(driver, last);
    await report('4 close the last outside tab from the menu of its tile');
  });
}

const scenario: Scenario = {
  name: 'probe 117 shown workspace',
  spec: '117',
  run: async (driver) => {
    const errors: string[] = [];
    const searches = new Map<string, Search>();
    await step(driver, errors, 'setup', async () => {
      record(driver, 'environment', await driver.evaluate(LISTEN));
      record(driver, 'workspace ids', await workspaceIds(driver));
    });
    const state = (label: string, reach: () => Promise<void>): Promise<void> => step(driver, errors, label, async () => {
      await step(driver, errors, `${label} reach`, reach);
      await measure(driver, label, searches);
    });
    await state('D measured', () => emptyTwo(driver));
    for (const layout of LAYOUTS) {
      await step(driver, errors, `layout measured / ${layout.name}`, () => measureLayout(driver, 'measured', layout));
    }
    await state('A in Lab One', () => selectWorkspace(driver, ONE));
    await state('B in Lab Two', () => selectWorkspace(driver, TWO));
    await state('C outside', () => selectWorkspace(driver, null));
    for (const layout of LAYOUTS) {
      await step(driver, errors, `layout outside / ${layout.name}`, () => measureLayout(driver, 'outside', layout));
    }
    await state('B2 in Lab Two again', () => selectWorkspace(driver, TWO));
    for (const layout of LAYOUTS) {
      await step(driver, errors, `layout normal / ${layout.name}`, () => measureLayout(driver, 'normal', layout));
    }
    await step(driver, errors, 'candidates', async () => {
      record(driver, 'candidate paths for the shown workspace id', candidates(searches, await workspaceIds(driver)));
    });
    await reverse(driver, errors);
    await selectWorkspace(driver, null).catch(() => undefined);
    record(driver, 'errors', errors);
    if (errors.length > 0) {
      throw new Error(`the probe recorded everything else in the notes; failed steps: ${errors.join(' | ')}`);
    }
  },
};

export default scenario;
