import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const LAST = '[data-vivarcdi-pinned-last]';
const MINUS = '[data-vivarcdi-pinned-minus]';
const PAGE = '<!doctype html><title>058</title><p>058</p>';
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

function quote(value: string): string {
  return escapeUnsafeChars(JSON.stringify(value));
}

async function pinTabs(driver: Driver, base: string, count: number, ids: number[]): Promise<void> {
  for (let index = 0; index < count; index += 1) {
    const created = await driver.evaluate<number>(`chrome.tabs.create({ url: ${quote(`${base}/p/${index}.html`)} }).then((tab) => tab.id)`);
    ids.push(created);
    try {
      await driver.waitFor(`chrome.tabs.get(${created}).then((tab) => tab.status === 'complete' && tab.url.startsWith('http'))`);
    } catch {
      throw new Error('a tab did not finish loading its page');
    }
    await driver.evaluate(`chrome.tabs.update(${created}, { pinned: true })`);
  }
}

const scenario: Scenario = {
  name: 'the separator and the minus work on the pinned group',
  spec: '058',
  run: async (driver) => {
    const count = maxTiles() + 1;
    const rows = `${driver.selector('pinnedGroup')} ${driver.selector('pinnedTab')}`;
    const ids: number[] = [];
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/html' }).end(PAGE);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const page = quote(`${base}/p/${count - 1}.html`);
    try {
      await pinTabs(driver, base, count, ids);
      try {
        await driver.waitFor(`Promise.all(${escapeUnsafeChars(JSON.stringify(ids))}.map((found) => chrome.tabs.get(found))).then((all) => all.every((tab) => tab.vivExtData && tab.vivExtData.includes('pinnedUrl')))`);
      } catch {
        throw new Error('the pinned pages were never saved');
      }
      await driver.waitForElement(rows);
      const id = ids[count - 1] as number;
      await driver.evaluate(`chrome.tabs.update(${id}, { active: true })`);
      await driver.evaluate(`(() => {
        const field = document.querySelector(${JSON.stringify(driver.selector('addressField'))});
        field.focus();
        field.select();
        document.execCommand('insertText', false, ${quote(`${base}/away.html`)});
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
      const minus = `${driver.selector('pinnedGroup')} ${LAST} ${MINUS}`;
      await driver.hover(minus);
      await driver.click(minus);
      const fresh = `${DISCARDED}.then((all) => all.filter((found) => !${escapeUnsafeChars(JSON.stringify(before))}.includes(found)))`;
      try {
        await driver.waitFor(`${fresh}.then((all) => all.length > 0)`);
      } catch {
        throw new Error('no tab was unloaded after the minus click');
      }
      const unloaded = (await driver.evaluate<number[]>(fresh))[0] as number;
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
      server.closeAllConnections();
      server.close();
    }
  },
};

export default scenario;
