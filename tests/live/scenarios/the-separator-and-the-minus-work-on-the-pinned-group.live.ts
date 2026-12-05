import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const LAST = '[data-vivarcdi-pinned-last]';
const MINUS = '[data-vivarcdi-pinned-minus]';
const AWAY = 'about:blank#058-away';
const DISCARDED = 'chrome.tabs.query({ discarded: true }).then((all) => all.map((tab) => tab.id))';

interface PayloadConfig {
  modules: { 'favorites-grid': { maxTiles: number } };
}

interface Seen {
  rows: number;
  lastMarked: boolean;
}

const UNSAFE_CHAR_MAP: Record<string, string> = {
  '<': '\\u003C',
  '>': '\\u003E',
  '/': '\\u002F',
  '\\': '\\\\',
  '\b': '\\b',
  '\f': '\\f',
  '\n': '\\n',
  '\r': '\\r',
  '\t': '\\t',
  '\0': '\\0',
  '\u2028': '\\u2028',
  '\u2029': '\\u2029',
};

function escapeUnsafeChars(value: string): string {
  return value.replace(/[<>/\\\b\f\n\r\t\0\u2028\u2029]/g, (char) => UNSAFE_CHAR_MAP[char] ?? char);
}

function maxTiles(): number {
  const config = JSON.parse(readFileSync(join(ROOT, 'src', 'config.json'), 'utf8')) as PayloadConfig;
  return config.modules['favorites-grid'].maxTiles;
}

async function pinTabs(driver: Driver, count: number, ids: number[]): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    const id = await driver.evaluate<number>(`(async () => {
      const tab = await chrome.tabs.create({ url: ${JSON.stringify(`about:blank#058-${index}`)} });
      await chrome.tabs.update(tab.id, { pinned: true });
      return tab.id;
    })()`);
    ids.push(id);
  }
}

const scenario: Scenario = {
  name: 'the separator and the minus work on the pinned group',
  spec: '058',
  run: async (driver) => {
    const count = maxTiles() + 1;
    const rows = `${driver.selector('pinnedGroup')} ${driver.selector('pinnedTab')}`;
    const ids: number[] = [];
    const page = escapeUnsafeChars(JSON.stringify(`about:blank#058-${count - 1}`));
    try {
      await pinTabs(driver, count, ids);
      await driver.waitForElement(rows);
      const id = ids[count - 1] as number;
      await driver.evaluate(`chrome.tabs.update(${id}, { active: true })`);
      await driver.evaluate(`(() => {
        const field = document.querySelector(${JSON.stringify(driver.selector('addressField'))});
        field.focus();
        field.select();
        document.execCommand('insertText', false, ${JSON.stringify(AWAY)});
      })()`);
      await driver.press('Enter');
      try {
        await driver.waitFor(`chrome.tabs.get(${id}).then((tab) => (tab.url || tab.pendingUrl) !== ${page})`);
      } catch {
        throw new Error('the pinned tab never left its pinned page after the typed address');
      }
      const lastMarked = `(() => {
        const all = [...document.querySelectorAll(${JSON.stringify(rows)})];
        return { rows: all.length, lastMarked: all.at(-1)?.closest(${JSON.stringify(LAST)}) != null };
      })()`;
      try {
        await driver.waitFor(`${lastMarked}.lastMarked`);
      } catch {
        const seen = await driver.evaluate<Seen>(lastMarked);
        throw new Error(`the last of ${seen.rows} pinned rows has no separator mark`);
      }
      const before = await driver.evaluate<number[]>(DISCARDED);
      await driver.click(`${driver.selector('pinnedGroup')} ${LAST} ${MINUS}`);
      try {
        await driver.waitFor(`chrome.tabs.query({ discarded: true }).then((all) => all.map((tab) => tab.id)).then((all) => all.length > 0)`);
      } catch {
        throw new Error('no tab was unloaded after the minus click');
      }
      const fresh = await driver.evaluate<number[], number[]>(`async (before) => {
        const all = await chrome.tabs.query({ discarded: true });
        const ids = all.map((tab) => tab.id);
        return ids.filter((found) => !before.includes(found));
      }`, before);
      const unloaded = fresh[0] as number;
      ids.push(unloaded);
      await driver.evaluate(`chrome.tabs.update(${unloaded}, { active: true })`);
      try {
        await driver.waitFor(`chrome.tabs.get(${unloaded}).then((tab) => (tab.url || tab.pendingUrl) === ${page})`);
      } catch {
        throw new Error('the unloaded tab did not reload its pinned page');
      }
    } finally {
      for (const id of ids) {
        await driver.evaluate(`chrome.tabs.remove(${id}).catch(() => undefined)`);
      }
    }
  },
};

export default scenario;
