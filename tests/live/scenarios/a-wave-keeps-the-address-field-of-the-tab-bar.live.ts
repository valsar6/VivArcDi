import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { AFTER, BEFORE, Toolbars } from './toolbar.js';
import type { ToolbarLists } from './toolbar.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

const USER_LIKE: ToolbarLists = {
  before: ['WorkspaceButton', 'TabButton', 'Extensions', 'FlexibleSpacer', 'AddressField', 'Spacer'],
  after: ['NewTab', 'FlexibleSpacer', 'FlexibleSpacer', 'UpdateButton'],
};

const KEPT = ['AddressField', 'UpdateButton'];
const DROPPED = 'Extensions';

interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

interface FieldLayout {
  found: boolean;
  toolbar: string | null;
  display: string | null;
  box: Box | null;
  groups: Array<{ toolbar: string; box: Box }>;
  names: { before: string[]; after: string[] };
}

const MEASURE = `(() => {
  const box = (element) => {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { left, top, width, height };
  };
  const field = document.querySelector('.toolbar-tabbar-before [data-name="AddressField"], .toolbar-tabbar-after [data-name="AddressField"]');
  const side = (element) => (element.closest('.toolbar-tabbar-before') ? 'before' : 'after');
  const groups = [...document.querySelectorAll('.toolbar-tabbar-before .tabbar-nested-buttons, .toolbar-tabbar-after .tabbar-nested-buttons')]
    .map((group) => ({ toolbar: side(group), box: box(group) }));
  const names = (name) => [...document.querySelectorAll('.toolbar-tabbar-' + name + ' [data-name]')].map((button) => button.dataset.name);
  const listed = { before: names('before'), after: names('after') };
  if (!field) return { found: false, toolbar: null, display: null, box: null, groups, names: listed };
  return { found: true, toolbar: side(field), display: getComputedStyle(field).display, box: box(field), groups, names: listed };
})()`;

async function writeUserLike(driver: Driver, toolbars: Toolbars): Promise<void> {
  await driver.evaluate(`(() => { vivaldi.prefs.set({ path: ${quoteForJavaScriptSource(BEFORE)}, value: JSON.parse(${quoteForJavaScriptSource(JSON.stringify(USER_LIKE.before))}) }); return true; })()`);
  await driver.evaluate(`(() => { vivaldi.prefs.set({ path: ${quoteForJavaScriptSource(AFTER)}, value: JSON.parse(${quoteForJavaScriptSource(JSON.stringify(USER_LIKE.after))}) }); return true; })()`);
  const read = await toolbars.read();
  if (JSON.stringify(read) !== JSON.stringify(USER_LIKE)) {
    throw new Error(`the user-like lists were not stored: ${JSON.stringify(read)}`);
  }
}

async function measure(driver: Driver): Promise<FieldLayout> {
  return driver.evaluate<FieldLayout>(MEASURE);
}

const visible = (layout: FieldLayout): boolean => layout.found && layout.display !== 'none' && layout.box !== null && layout.box.width > 0 && layout.box.height > 0;

async function expectKept(driver: Driver, toolbars: Toolbars, wave: string): Promise<void> {
  await toolbars.choose(wave);
  const lists = await toolbars.read();
  const all = [...lists.before, ...lists.after];
  const missing = KEPT.filter((name) => !all.includes(name));
  const layout = await measure(driver).catch((): FieldLayout => ({ found: false, toolbar: null, display: null, box: null, groups: [], names: { before: [], after: [] } }));
  if (missing.length > 0) {
    throw new Error(`${wave} lost ${missing.join(', ')}: the lists are ${JSON.stringify(lists)}; layout ${JSON.stringify(layout)}`);
  }
  if (all.includes(DROPPED)) {
    throw new Error(`${wave} kept ${DROPPED}: the lists are ${JSON.stringify(lists)}`);
  }
  await driver.waitFor(`document.querySelector('[data-name="AddressField"]')`).catch(() => undefined);
  const settled = await measure(driver);
  if (!visible(settled)) {
    throw new Error(`${wave}: the address field is not visible; lists ${JSON.stringify(lists)}; layout ${JSON.stringify(settled)}`);
  }
}

const scenario: Scenario = {
  name: 'a wave keeps the address field of the tab bar',
  spec: '074',
  run: async (driver) => {
    const toolbars = new Toolbars(driver);
    await toolbars.ready();
    const original = await toolbars.read();
    try {
      await writeUserLike(driver, toolbars);
      for (const wave of ['ripple', 'swell', 'breaking-wave']) {
        await expectKept(driver, toolbars, wave);
        await writeUserLike(driver, toolbars);
      }
      await toolbars.choose('ripple');
      await toolbars.choose('still-water');
      const read = await toolbars.read();
      if (JSON.stringify(read) !== JSON.stringify(USER_LIKE)) {
        throw new Error(`still water left ${JSON.stringify(read)}, the lists were ${JSON.stringify(USER_LIKE)}`);
      }
    } finally {
      await toolbars.restore(original);
    }
  },
};

export default scenario;
