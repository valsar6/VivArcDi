import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { openSelector, webviewOf } from './peekLab.js';

const POSITION = 'vivaldi.tabs.bar.position';
const pause = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

async function scriptsIn(driver: Driver, id: number): Promise<string> {
  return driver.evaluate<string>(`new Promise((resolve) => {
    const view = document.querySelector(${JSON.stringify(webviewOf(driver, id))});
    const late = setTimeout(() => resolve('no answer'), 3000);
    try {
      view.executeScript({ code: "location.pathname + ' ' + Object.getOwnPropertyNames(globalThis).filter((name) => name.startsWith('VivArcDi')).join(',')" }, (result) => {
        clearTimeout(late);
        resolve(JSON.stringify(result) + (chrome.runtime.lastError ? ' error ' + chrome.runtime.lastError.message : ''));
      });
    } catch (error) { clearTimeout(late); resolve('threw ' + error); }
  })`);
}

async function peekOpens(driver: Driver, page: string, link: string): Promise<string> {
  await driver.evaluateInTab(page, `(() => {
    const link = document.createElement('a');
    link.href = ${JSON.stringify(link)};
    link.addEventListener('click', (event) => event.preventDefault());
    document.body.append(link);
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, shiftKey: true, button: 0 }));
    link.remove();
  })()`);
  await pause(1500);
  const open = await driver.exists(openSelector(driver));
  await driver.evaluate(`document.querySelector('.vivarcdi-peek-close')?.click()`);
  await pause(1000);
  return open ? 'peek opens' : 'NO PEEK';
}

async function follow(driver: Driver, { base, link }: { base: string; link: string }, name: string, moves: string[]): Promise<string[]> {
  const lines: string[] = [];
  const id = await driver.evaluate<number>(`chrome.tabs.create({ url: '${base}/one-${name}', active: true }).then((tab) => tab.id)`);
  const say = async (mark: string, page: string): Promise<void> =>
    void lines.push(`${name}, ${mark}: ${await scriptsIn(driver, id)} | ${await peekOpens(driver, page, link).catch((error: unknown) => `error ${String(error)}`)}`);
  const go = async (page: string): Promise<void> => {
    await driver.evaluate(`chrome.tabs.update(${id}, { url: '${base}${page}' }).then(() => true)`);
    await pause(2500);
  };
  await pause(2500);
  await say('first page', `/one-${name}`);
  for (const position of moves) {
    await driver.evaluate(`(() => { vivaldi.prefs.set({ path: '${POSITION}', value: '${position}' }); return true; })()`);
    await pause(1000);
  }
  await say('same page after the moves', `/one-${name}`);
  await go(`/two-${name}`);
  await say('next page', `/two-${name}`);
  await driver.evaluate(`(() => {
    const event = new Event('loadcommit');
    event.isTopLevel = true;
    document.querySelector(${JSON.stringify(webviewOf(driver, id))}).dispatchEvent(event);
    return true;
  })()`);
  await pause(1500);
  await say('same page, scripts put again by hand', `/two-${name}`);
  await driver.evaluate(`chrome.tabs.remove(${id}).then(() => true)`);
  return lines;
}

const scenario: Scenario = {
  name: 'a silent tab loses the page scripts',
  spec: '742',
  run: async (driver) => {
    const server = createServer((request, response) => {
      response.writeHead(200, { 'Content-Type': 'text/html' }).end(`<!doctype html><title>${request.url}</title><h1>${request.url}</h1>`);
    });
    await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
    const { port } = server.address() as AddressInfo;
    const base = `http://127.0.0.1:${port}`;
    const link = `http://localhost:${port}/link`;
    const lines: string[] = [];
    try {
      for (const [name, moves] of [['control', []], ['top', ['top', 'left']], ['right', ['right', 'left']]] as Array<[string, string[]]>) {
        lines.push(...(await follow(driver, { base, link }, name, moves).catch((error: unknown) => [`${name} ERROR ${String(error)}`])));
      }
    } finally {
      server.closeAllConnections();
      server.close();
    }
    throw new Error(`PROBE ${lines.join(' ## ')}`);
  },
};

export default scenario;
