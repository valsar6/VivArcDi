import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { BLANK_PAGE, SECOND_BLANK_PAGE } from './fixturePages.js';
import { AFTER, BEFORE, Toolbars } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const ADDRESS_BAR_VISIBLE = 'vivaldi.address_bar.visible';
const NAVIGATION = ['Back', 'Forward', 'Reload'];
const SPACER = 'FlexibleSpacer';
const EDGE_TOLERANCE = 8;
const FIRST_PAGE = BLANK_PAGE;
const SECOND_PAGE = SECOND_BLANK_PAGE;

const USER_LIKE: ToolbarLists = {
  before: ['WorkspaceButton', 'TabButton', 'Extensions', 'FlexibleSpacer', 'AddressField', 'Spacer'],
  after: ['NewTab', 'FlexibleSpacer', 'FlexibleSpacer', 'UpdateButton'],
};

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  bottom: number;
}

interface ButtonState {
  name: string;
  display: string | null;
  box: Box | null;
  group: number | null;
}

interface NavigationLayout {
  buttons: ButtonState[];
  field: { display: string | null; box: Box | null };
  groups: Box[];
  toolbar: Box | null;
}

const MEASURE = `(() => {
  const box = (element) => {
    const { left, top, width, height, bottom } = element.getBoundingClientRect();
    return { left, top, width, height, bottom };
  };
  const bars = '.toolbar-tabbar-before, .toolbar-tabbar-after';
  const find = (name) => document.querySelector(bars.split(', ').map((bar) => bar + ' [data-name="' + name + '"]').join(', '));
  const groups = [...document.querySelectorAll('.toolbar-tabbar-before .tabbar-nested-buttons, .toolbar-tabbar-after .tabbar-nested-buttons')];
  const buttons = ${JSON.stringify(NAVIGATION)}.map((name) => {
    const element = find(name);
    if (!element) return { name, display: null, box: null, group: null };
    const group = element.closest('.tabbar-nested-buttons');
    return { name, display: getComputedStyle(element).display, box: box(element), group: group ? groups.indexOf(group) : null };
  });
  const field = find('AddressField');
  const holder = find('Reload')?.closest(bars);
  return {
    toolbar: holder ? box(holder) : null,
    buttons,
    field: field ? { display: getComputedStyle(field).display, box: box(field) } : { display: null, box: null },
    groups: groups.map(box),
  };
})()`;

const shown = (box: Box | null, display: string | null): boolean => box !== null && display !== 'none' && box.width > 0 && box.height > 0;

async function readVisibility(driver: Driver): Promise<unknown> {
  return driver.evaluate(`new Promise((resolve) => vivaldi.prefs.get(${quoteForJavaScriptSource(ADDRESS_BAR_VISIBLE)}, (result) => resolve(result.value)))`);
}

async function setPref(driver: Driver, path: string, value: unknown): Promise<void> {
  await driver.evaluate(`(() => { vivaldi.prefs.set({ path: ${quoteForJavaScriptSource(path)}, value: JSON.parse(${quoteForJavaScriptSource(JSON.stringify(value))}) }); return true; })()`);
}

async function writeUserLike(driver: Driver, toolbars: Toolbars): Promise<void> {
  await setPref(driver, BEFORE, USER_LIKE.before);
  await setPref(driver, AFTER, USER_LIKE.after);
  const read = await toolbars.read();
  if (JSON.stringify(read) !== JSON.stringify(USER_LIKE)) {
    throw new Error(`the user-like lists were not stored: ${JSON.stringify(read)}`);
  }
}

async function tabAt(driver: Driver, url: string, tabId: number | null): Promise<number> {
  return driver.evaluate<number>(`(async () => {
    const wanted = ${JSON.stringify(url)};
    const known = ${JSON.stringify(tabId)};
    const tab = known === null ? await chrome.tabs.create({ url: wanted, active: true }) : await chrome.tabs.update(known, { url: wanted });
    for (let tries = 0; tries < 100; tries++) {
      const now = await chrome.tabs.get(tab.id);
      if (now.url === wanted && now.status === 'complete') return tab.id;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    throw new Error('the tab did not reach ' + wanted);
  })()`);
}

async function activeUrlIs(driver: Driver, tabId: number, url: string): Promise<boolean> {
  return driver.evaluate<boolean>(`(async () => {
    for (let tries = 0; tries < 100; tries++) {
      const now = await chrome.tabs.get(${tabId});
      if (now.url === ${JSON.stringify(url)}) return true;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return false;
  })()`);
}

function expectListed(wave: string, lists: ToolbarLists): void {
  const holder = lists.before.includes('AddressField') ? lists.before : lists.after;
  const at = holder.indexOf('AddressField');
  const expected = [SPACER, ...NAVIGATION];
  const before = holder.slice(Math.max(0, at - expected.length), at);
  if (at < 0 || JSON.stringify(before) !== JSON.stringify(expected)) {
    throw new Error(`${wave}: a FlexibleSpacer, Back, Forward and Reload are not directly before AddressField in ${JSON.stringify(lists)}`);
  }
}

function groupOf(layout: NavigationLayout, note: string): number {
  const groups = new Set(layout.buttons.map(({ group }) => group));
  const [group] = [...groups];
  if (groups.size !== 1 || group === null || group === undefined) {
    throw new Error(`the buttons are not in one .tabbar-nested-buttons group; ${note}`);
  }
  return group;
}

const boxOf = (layout: NavigationLayout, name: string): Box | null => layout.buttons.find((button) => button.name === name)?.box ?? null;

function expectRight(layout: NavigationLayout, note: string): void {
  const [reload, back, toolbar] = [boxOf(layout, 'Reload'), boxOf(layout, 'Back'), layout.toolbar];
  if (reload === null || back === null || toolbar === null) {
    throw new Error(`the buttons or their toolbar have no box; ${note}`);
  }
  const gap = toolbar.left + toolbar.width - (reload.left + reload.width);
  if (Math.abs(gap) > EDGE_TOLERANCE) {
    throw new Error(`Reload does not end at the right edge of the toolbar; ${note}`);
  }
  if (back.left <= toolbar.left + toolbar.width / 2) {
    throw new Error(`the group is not in the right half of the toolbar; ${note}`);
  }
}

function expectDrawn(wave: string, layout: NavigationLayout): void {
  const note = `${wave}: layout ${JSON.stringify(layout)}`;
  const hidden = layout.buttons.filter(({ box, display }) => !shown(box, display));
  if (hidden.length > 0) {
    throw new Error(`${hidden.map(({ name }) => name).join(', ')} not visible; ${note}`);
  }
  const group = groupOf(layout, note);
  if (!shown(layout.field.box, layout.field.display)) {
    throw new Error(`the address field is not visible; ${note}`);
  }
  expectRight(layout, note);
  const bottom = layout.groups[group]?.bottom ?? Number.POSITIVE_INFINITY;
  if (bottom > (layout.field.box?.top ?? 0) + 0.5) {
    throw new Error(`the group is not above the address field row; ${note}`);
  }
}

async function expectBackWorks(driver: Driver, wave: string): Promise<void> {
  const tabId = await tabAt(driver, FIRST_PAGE, null);
  await tabAt(driver, SECOND_PAGE, tabId);
  await driver.click('.toolbar-tabbar-before [data-name="Back"], .toolbar-tabbar-after [data-name="Back"]');
  if (!(await activeUrlIs(driver, tabId, FIRST_PAGE))) {
    throw new Error(`${wave}: clicking Back did not return to ${FIRST_PAGE}`);
  }
  await driver.evaluate(`chrome.tabs.remove(${tabId}).then(() => true)`);
}

async function expectWave(driver: Driver, toolbars: Toolbars, wave: string): Promise<void> {
  await toolbars.choose(wave);
  expectListed(wave, await toolbars.read());
  await driver.waitFor(`document.querySelector('[data-name="Reload"]')`).catch(() => undefined);
  expectDrawn(wave, await driver.evaluate<NavigationLayout>(MEASURE));
  await expectBackWorks(driver, wave);
}

const scenario: Scenario = {
  name: 'a wave shows back forward and reload above the address field',
  spec: '074',
  run: async (driver) => {
    const toolbars = new Toolbars(driver);
    await toolbars.ready();
    const original = await toolbars.read();
    const visibility = await readVisibility(driver);
    try {
      await setPref(driver, ADDRESS_BAR_VISIBLE, false);
      for (const wave of ['ripple', 'swell', 'breaking-wave']) {
        await writeUserLike(driver, toolbars);
        await expectWave(driver, toolbars, wave);
      }
    } finally {
      await setPref(driver, ADDRESS_BAR_VISIBLE, visibility);
      await toolbars.restore(original);
    }
  },
};

export default scenario;
