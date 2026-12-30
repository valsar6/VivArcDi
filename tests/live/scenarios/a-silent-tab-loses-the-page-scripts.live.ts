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
      view.executeScript({ code: "location.pathname + ' born ' + Math.round(performance.timeOrigin % 1e7) + ' ' + Object.getOwnPropertyNames(globalThis).filter((name) => name.startsWith('VivArcDi')).join(',')" }, (result) => {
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

const REMEDIES: Record<string, string> = {
  nothing: 'null',
  reload: 'await chrome.tabs.reload(id)',
  discard: `const other = await chrome.tabs.create({ url: 'about:blank', active: true }); await pause(800);
    const gone = await chrome.tabs.discard(id); await pause(800);
    await chrome.tabs.update(gone?.id ?? id, { active: true }); await pause(1500); await chrome.tabs.remove(other.id);
    return 'id ' + id + ' -> ' + gone?.id`,
  apis: `const code = 'document.title';
    const old = await new Promise((resolve) => { try { chrome.tabs.executeScript(id, { code }, (result) => resolve(JSON.stringify(result) + ' ' + (chrome.runtime.lastError?.message ?? ''))); } catch (error) { resolve('threw ' + error); } });
    const fresh = await (async () => JSON.stringify(await chrome.scripting.executeScript({ target: { tabId: id }, func: () => document.title })))().catch((error) => 'threw ' + error);
    return 'tabs.executeScript ' + old + ' ; scripting ' + fresh`,
  again: `const view = document.querySelector('webview[tab_id="' + id + '"]'); const { parentNode, nextSibling } = view;
    view.remove(); await pause(300); parentNode.insertBefore(view, nextSibling)`,
};

async function follow(driver: Driver, { base, link }: { base: string; link: string }, name: string): Promise<string[]> {
  const lines: string[] = [];
  const back = await driver.evaluate<number>(`chrome.tabs.create({ url: '${base}/back-${name}', active: true }).then((tab) => tab.id)`);
  await pause(2000);
  let id = await driver.evaluate<number>(`chrome.tabs.create({ url: '${base}/one-${name}', active: true }).then((tab) => tab.id)`);
  await pause(2500);
  const say = async (mark: string, page: string): Promise<void> =>
    void lines.push(`${name}, ${mark}: ${await scriptsIn(driver, id)} | ${await peekOpens(driver, page, link).catch((error: unknown) => `error ${String(error)}`)}`);
  lines.push(`${name}, first page: ${await scriptsIn(driver, id)}`);
  for (const position of ['right', 'left']) {
    await driver.evaluate(`(() => { vivaldi.prefs.set({ path: '${POSITION}', value: '${position}' }); return true; })()`);
    await pause(1000);
    lines.push(`${name}, bar on the ${position}: ${await scriptsIn(driver, id)} ; background tab ${await scriptsIn(driver, back)}`);
  }
  const did = await driver.evaluate<string>(`(async () => {
    const id = ${id}; const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    try { return String(await (async () => { ${REMEDIES[name]} })()); } catch (error) { return 'threw ' + error; }
  })()`);
  await pause(2500);
  id = await driver.evaluate<number>(`chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => tab.id)`);
  lines.push(`${name}, remedy said: ${did}, active tab ${id}`);
  await say('after the remedy', `/one-${name}`);
  await driver.evaluate(`chrome.tabs.update(${id}, { url: '${base}/two-${name}' }).then(() => true)`);
  await pause(2500);
  await say('next page', `/two-${name}`);
  await driver.evaluate(`chrome.tabs.remove([${id}, ${back}]).then(() => true)`);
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
      for (const name of Object.keys(REMEDIES)) {
        lines.push(...(await follow(driver, { base, link }, name).catch((error: unknown) => [`${name} ERROR ${String(error)}`])));
      }
    } finally {
      server.closeAllConnections();
      server.close();
    }
    throw new Error(`PROBE ${lines.join(' ## ')}`);
  },
};

export default scenario;
