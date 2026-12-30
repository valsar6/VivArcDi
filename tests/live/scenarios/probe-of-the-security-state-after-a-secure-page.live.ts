import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { BLANK_PAGE } from './fixturePages.js';

const SECURE = 'https://example.com/';
const START = 'chrome://vivaldi-webui/startpage';

async function newTab(driver: Driver, url: string): Promise<number> {
  return driver.evaluate<number>(`chrome.tabs.create({ url: ${JSON.stringify(url)}, active: true }).then((tab) => tab.id)`);
}

async function settle(driver: Driver, id: number, url: string): Promise<string> {
  return driver.evaluate<string>(`(async () => {
    const pause = () => new Promise((resolve) => setTimeout(resolve, 100));
    const read = () => [...document.querySelectorAll('.SiteInfoButton')].map((node) => {
      const key = Object.keys(node).find((name) => name.startsWith('__reactFiber'));
      let fiber = node[key];
      while (fiber && !(fiber.memoizedProps && 'sslState' in fiber.memoizedProps)) fiber = fiber.return;
      const { sslState, isLoading, pageId, url } = fiber?.memoizedProps ?? {};
      return { sslState, isLoading, pageId, url };
    }).filter((badge) => badge.pageId === ${id});
    let tab;
    for (let turn = 0; turn < 150; turn += 1) {
      tab = await chrome.tabs.get(${id});
      if (tab.status === 'complete' && tab.url.startsWith(${JSON.stringify(url)})) break;
      await pause();
    }
    const seen = [];
    for (let turn = 0; turn < 40; turn += 1) {
      const now = JSON.stringify(read());
      if (seen.at(-1) !== now) seen.push(now);
      await pause();
    }
    return JSON.stringify({ url: tab.url, status: tab.status, seen });
  })()`);
}

async function hop(driver: Driver, id: number, url: string): Promise<string> {
  await driver.evaluate(`(async () => {
    await chrome.tabs.update(${id}, { url: ${JSON.stringify(url)} });
    for (let turn = 0; turn < 100; turn += 1) {
      const tab = await chrome.tabs.get(${id});
      if (tab.url === ${JSON.stringify(url)}) break;
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    return true;
  })()`);
  return 'hop';
}

async function go(driver: Driver, id: number, url: string): Promise<string> {
  await driver.evaluate(`chrome.tabs.update(${id}, { url: ${JSON.stringify(url)} }).then(() => true)`);
  return settle(driver, id, url);
}

const scenario: Scenario = {
  name: 'probe of the security state after a secure page',
  spec: '082',
  run: async (driver) => {
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>plain</title><h1>plain</h1>');
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const local = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    const lines: string[] = [];
    try {
      for (const [name, first] of [['secure', SECURE], ['start', START]] as const) {
        for (const quick of [false, true]) {
          const id = await newTab(driver, first);
          lines.push(`${name} ${await settle(driver, id, first)}`);
          const middle = quick ? await hop(driver, id, BLANK_PAGE) : await go(driver, id, BLANK_PAGE);
          lines.push(`${name}>file ${middle}`);
          lines.push(`${name}>file>local quick=${String(quick)} ${await go(driver, id, local)}`);
        }
        const id = await newTab(driver, first);
        await settle(driver, id, first);
        await go(driver, id, BLANK_PAGE);
        await hop(driver, id, first);
        await hop(driver, id, BLANK_PAGE);
        lines.push(`${name}>file>${name}>file>local all quick ${await go(driver, id, local)}`);
      }
    } finally {
      server.closeAllConnections();
      server.close();
    }
    throw new Error(`PROBE ${lines.join(' ## ')}`);
  },
};

export default scenario;
