import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { networkInterfaces } from 'node:os';
import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';

async function watch(driver: Driver, url: string): Promise<string> {
  return driver.evaluate<string>(`(async () => {
    const pause = () => new Promise((resolve) => setTimeout(resolve, 100));
    const [first] = await chrome.tabs.query({ active: true, currentWindow: true });
    const read = () => [...document.querySelectorAll('.SiteInfoButton')].map((node) => {
      const key = Object.keys(node).find((name) => name.startsWith('__reactFiber'));
      let fiber = node[key];
      while (fiber && !(fiber.memoizedProps && 'sslState' in fiber.memoizedProps)) fiber = fiber.return;
      const { sslState, isLoading, pageId, url } = fiber?.memoizedProps ?? {};
      return [sslState, isLoading, pageId, url].join(' ');
    }).join(' + ');
    const seen = [];
    if (${JSON.stringify(url)}) await chrome.tabs.update(first.id, { url: ${JSON.stringify(url)} });
    for (let turn = 0; turn < 60; turn += 1) {
      const now = read();
      if (seen.at(-1) !== now) seen.push(now);
      await pause();
    }
    const tab = await chrome.tabs.get(first.id);
    return JSON.stringify({ tab: tab.id, url: tab.url, status: tab.status, seen });
  })()`);
}

const scenario: Scenario = {
  name: 'the open address shows the warning of an insecure page',
  spec: '082',
  run: async (driver) => {
    const outside = Object.values(networkInterfaces()).flat().find((entry) => entry?.family === 'IPv4' && !entry.internal)?.address ?? 'none';
    const server = createServer((_request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>plain</title><h1>plain</h1>');
    });
    await new Promise<void>((done) => server.listen(0, '0.0.0.0', done));
    const { port } = server.address() as AddressInfo;
    const lines = [`before ${await watch(driver, '')}`];
    try {
      await withAddressInTabBar(driver, async () => {
        lines.push(`local ${await watch(driver, `http://127.0.0.1:${port}/`)}`);
        lines.push(`outside ${await watch(driver, `http://${outside}:${port}/`)}`);
        lines.push(`local again ${await watch(driver, `http://127.0.0.1:${port}/`)}`);
      });
    } finally {
      server.closeAllConnections();
      server.close();
    }
    throw new Error(`PROBE ${lines.join(' ## ')}`);
  },
};

export default scenario;
