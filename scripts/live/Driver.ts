import { setTimeout as sleep } from 'node:timers/promises';
import type { CdpConnection, CdpParams } from './cdp/CdpConnection.js';
import { isRemoteTruthy, throwIfThrown } from './cdp/RemoteValue.js';
import { FailureShot } from './FailureShot.js';
import { OPEN_FRESH_TAB, keepOnlyTabSource } from './FreshTab.js';
import { clickFrameSource } from './ClickFrame.js';
import type { ClickFrame } from './ClickFrame.js';
import { quoteForJavaScriptSource } from './JavaScriptSource.js';
import { pressKey } from './KeyPress.js';
import type { Modifier } from './KeyPress.js';

export type { Modifier };

export interface Point {
  x: number;
  y: number;
}

const WAIT_MS = 10_000;
const POLL_MS = 100;
const DRAG_STEPS = 8;
const SETTLE_MS = 1_000;
const HELD = 1;
const RELEASED = 0;

export interface TabTargets {
  /**
   * @param urlSuffix The end of the address of a tab, such as `/vivarcdi/settings.html`.
   * @returns A connection to the target of that tab, which the caller closes.
   */
  connect(urlSuffix: string): Promise<CdpConnection>;
}

const NO_TABS: TabTargets = { connect: () => Promise.reject(new Error('No tab targets are available to this driver')) };

export class Driver {
  #cdp: CdpConnection;
  #selectors: Readonly<Record<string, string>>;
  #tabs: TabTargets;
  #note: (text: string) => void;
  /**
   * The screenshot taken at the first failure of the current check, before any cleanup.
   */
  public readonly failureShot = new FailureShot();

  /**
   * The API scenarios use to act on window.html; it hides the protocol.
   *
   * @param cdp Connection to window.html.
   * @param selectors The selector catalog of the running Vivaldi version.
   * @param tabs Opens the debugging target of a page tab, for the scenarios that act inside one.
   * @param note Adds a line under the report table, for what a scenario saw that does not fail the run.
   */
  constructor(
    cdp: CdpConnection, selectors: Record<string, string>, tabs: TabTargets = NO_TABS, note: (text: string) => void = () => undefined,
  ) {
    this.#cdp = cdp;
    this.#selectors = selectors;
    this.#tabs = tabs;
    this.#note = note;
  }

  /**
   * @param text A line for the report notes; the run does not fail for it.
   */
  public note(text: string): void {
    this.#note(text);
  }

  /**
   * @param name Selector name from `src/selectors/<version>.json`.
   * @returns The CSS selector.
   * @throws {Error} When the catalog does not define it.
   */
  public selector(name: string): string {
    const selector = this.#selectors[name];
    if (selector === undefined) {
      throw new Error(`Selector "${name}" is not in the catalog`);
    }
    return selector;
  }

  /**
   * Evaluates an expression in window.html and waits for it when it is a promise.
   *
   * @param expression JavaScript source.
   * @returns The value, copied as JSON.
   * @throws {Error} When the expression throws.
   */
  public async evaluate<T>(expression: string): Promise<T> {
    return this.failureShot.onFailure(Driver.#evaluateOn<T>(this.#cdp, expression), () => this.screenshot());
  }

  /**
   * Evaluates an expression inside a page tab, for example the VivArcDi settings page, through the
   * debugging target of that tab; `webview.executeScript` may be refused there.
   *
   * @param urlSuffix The end of the address of the tab, such as `/vivarcdi/settings.html`.
   * @param expression JavaScript source.
   * @returns The value, copied as JSON.
   * @throws {Error} When the tab has no target or the expression throws.
   */
  public async evaluateInTab<T>(urlSuffix: string, expression: string): Promise<T> {
    const tab = await this.#tabs.connect(urlSuffix);
    try {
      return await Driver.#evaluateOn<T>(tab, expression);
    } finally {
      tab.close();
    }
  }

  /**
   * Clicks the centre of an element inside a page tab with the left mouse button.
   *
   * @param urlSuffix The end of the address of the tab.
   * @param css CSS selector inside that page.
   * @throws {Error} When the tab has no target or nothing matches.
   */
  public async clickInTab(urlSuffix: string, css: string): Promise<void> {
    const tab = await this.#tabs.connect(urlSuffix);
    try {
      const point = await Driver.#evaluateOn<Point | null>(
        tab,
        `(() => { const box = document.querySelector(${quoteForJavaScriptSource(css)})?.getBoundingClientRect();
          return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null; })()`,
      );
      if (point === null) {
        throw new Error(`Nothing matches ${css} in the tab ${urlSuffix}`);
      }
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
        await tab.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
      }
    } finally {
      tab.close();
    }
  }

  /**
   * @param css CSS selector.
   * @returns Whether window.html has a matching element.
   */
  public async exists(css: string): Promise<boolean> {
    return this.evaluate<boolean>(`document.querySelector(${quoteForJavaScriptSource(css)}) !== null`);
  }

  /**
   * Waits until an expression is truthy, awaiting it first when it is a promise.
   *
   * @param expression JavaScript source evaluated repeatedly; a promise is awaited before its value is tested.
   * @param waitMs How long to wait.
   * @throws {Error} When the expression stays falsy.
   */
  public async waitFor(expression: string, waitMs = WAIT_MS): Promise<void> {
    const deadline = Date.now() + waitMs;
    while (!isRemoteTruthy(await this.failureShot.onFailure(Driver.#runtimeEvaluate(this.#cdp, expression, false), () => this.screenshot()))) {
      if (Date.now() > deadline) {
        throw await this.failureShot.timeout(`Timed out waiting for ${expression}`, () => this.screenshot());
      }
      await sleep(POLL_MS);
    }
  }

  /**
   * @param css CSS selector of an element that must appear.
   */
  public async waitForElement(css: string): Promise<void> {
    await this.waitFor(`document.querySelector(${quoteForJavaScriptSource(css)})`);
  }

  /**
   * @param css CSS selector.
   * @param text Text the element must contain; any element matches when omitted.
   * @returns The centre of the first matching element, in window.html coordinates.
   * @throws {Error} When nothing matches.
   */
  public async centre(css: string, text = ''): Promise<Point> {
    const point = await this.evaluate<Point | null>(
      `(() => { const box = [...document.querySelectorAll(${quoteForJavaScriptSource(css)})]
        .find((element) => element.textContent.includes(${quoteForJavaScriptSource(text)}))?.getBoundingClientRect();
        return box ? { x: box.x + box.width / 2, y: box.y + box.height / 2 } : null; })()`,
    );
    if (point === null) {
      throw new Error(`Nothing matches ${css} ${text}`.trim());
    }
    return point;
  }

  /**
   * Clicks the centre of an element with the left mouse button, as a person would, once its rect has
   * stopped moving.
   *
   * @param css CSS selector.
   * @param text Text the element must contain, to pick one of several matches.
   * @throws {Error} When nothing matches or another element covers the centre.
   */
  public async click(css: string, text = ''): Promise<void> {
    await this.clickAt(await this.#settledCentre(css, text));
  }

  /**
   * Clicks a point of the window with the left mouse button, as a person would.
   *
   * @param point Where to click, in window.html coordinates.
   */
  public async clickAt(point: Point): Promise<void> {
    await this.#mouse('mouseMoved', point);
    await this.#mouse('mousePressed', point);
    await this.#mouse('mouseReleased', point);
  }

  /**
   * Clicks the centre of an element with the right mouse button, once its rect has stopped moving.
   *
   * @param css CSS selector.
   * @throws {Error} When nothing matches or another element covers the centre.
   */
  public async rightClick(css: string): Promise<void> {
    const point = await this.#settledCentre(css, '');
    await this.#mouse('mouseMoved', point);
    for (const type of ['mousePressed', 'mouseReleased']) {
      await this.#cdp.send('Input.dispatchMouseEvent', { type, ...point, button: 'right', clickCount: 1 });
    }
  }

  /**
   * Moves the mouse onto the centre of an element without pressing, as a person hovers it.
   *
   * @param css CSS selector.
   */
  public async hover(css: string): Promise<void> {
    await this.#mouse('mouseMoved', await this.centre(css));
  }

  /**
   * Drags from the centre of one element to the centre of another in small steps.
   *
   * @param from CSS selector of the dragged element.
   * @param to CSS selector of the drop target.
   */
  public async drag(from: string, to: string): Promise<void> {
    await this.#dragBetween(await this.centre(from), await this.centre(to));
  }

  /**
   * Drags from the centre of an element to a point in small steps, holding the left button through every move.
   * The last move is at the exact point; `beforeRelease` runs there, with the button still held, so a scenario
   * can wait for what the drag shows before it lets go. The button is released also when that wait fails.
   *
   * @param from CSS selector of the dragged element.
   * @param point Where the drag ends, in window.html coordinates.
   * @param beforeRelease Runs after the last move and before the release; its failure is rethrown after the release.
   */
  public async dragToPoint(from: string, point: Point, beforeRelease?: () => Promise<void>): Promise<void> {
    await this.#dragBetween(await this.centre(from), point, beforeRelease);
  }

  /**
   * Presses and releases one key as a real keyboard sends it: with its physical code, its virtual key
   * code and, for a key that makes text, that text. Without the virtual key code the browser runs no
   * default action of the key, so Enter and Space would not activate a button.
   *
   * @param key Key name, e.g. `Enter`, or one character, e.g. `t`.
   * @param modifiers Keys held down meanwhile.
   * @throws {Error} When the driver has no definition for a named key.
   */
  public async press(key: string, modifiers: Modifier[] = []): Promise<void> {
    await pressKey(this.#cdp, key, modifiers);
  }

  /**
   * Presses and releases one key inside a page tab, as `press` does in window.html.
   *
   * @param urlSuffix The end of the address of the tab.
   * @param key Key name, e.g. `Enter`, or one character, e.g. `t`.
   * @param modifiers Keys held down meanwhile.
   * @throws {Error} When the tab has no target or the driver has no definition for a named key.
   */
  public async pressInTab(urlSuffix: string, key: string, modifiers: Modifier[] = []): Promise<void> {
    const tab = await this.#tabs.connect(urlSuffix);
    try {
      await pressKey(tab, key, modifiers);
    } finally {
      tab.close();
    }
  }

  /**
   * @param key Key in `chrome.storage.local`.
   * @returns Its value, or undefined.
   */
  public async storage<T>(key: string): Promise<T | undefined> {
    const name = quoteForJavaScriptSource(key);
    return this.evaluate<T | undefined>(`chrome.storage.local.get(${name}).then((items) => items[${name}])`);
  }

  /**
   * Returns to the first workspace with a single new tab, so that no tab of an earlier scenario is used again.
   */
  public async reset(): Promise<void> {
    await this.evaluate(`(() => {
      const say = (element) => element === null ? 'null' : element.localName + '#' + element.id + '.' + String(element.className).slice(0, 30) + (element.tab_id ? '@' + element.tab_id : '');
      const start = performance.now();
      globalThis.focusLog = [];
      globalThis.focusMark = (text) => focusLog.push(Math.round(performance.now() - start) + ' ' + text + ' active=' + say(document.activeElement));
      globalThis.focusStop?.abort();
      globalThis.focusStop = new AbortController();
      for (const type of ['focusin', 'focusout']) {
        document.addEventListener(type, (event) => focusMark(type + ' ' + say(event.target)), { capture: true, signal: focusStop.signal });
      }
      focusMark('reset');
    })()`);
    const id = await this.evaluate<number>(OPEN_FRESH_TAB);
    await this.waitFor(`chrome.tabs.get(${id}).then((tab) => tab.status === 'complete')`);
    const closed = await this.evaluate<string | null>(keepOnlyTabSource(id));
    if (closed !== null) {
      await this.waitFor(`document.querySelector(${quoteForJavaScriptSource(closed)}) === null`);
    }
  }

  /**
   * @returns A PNG of window.html as it looks now.
   */
  public async screenshot(): Promise<Buffer> {
    const { data } = await this.#cdp.send('Page.captureScreenshot', { format: 'png' });
    return Buffer.from(String(data), 'base64');
  }

  static async #runtimeEvaluate(cdp: CdpConnection, expression: string, returnByValue: boolean): Promise<unknown> {
    const reply = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue });
    throwIfThrown(reply);
    return reply['result'];
  }

  static async #evaluateOn<T>(cdp: CdpConnection, expression: string): Promise<T> {
    return ((await Driver.#runtimeEvaluate(cdp, expression, true)) as { value?: T } | undefined)?.value as T;
  }

  async #settledCentre(css: string, text: string): Promise<Point> {
    const deadline = Date.now() + SETTLE_MS;
    let frame = await this.evaluate<ClickFrame>(clickFrameSource(css, text));
    while (frame.first.point !== null && frame.first.box !== frame.second.box && Date.now() < deadline) {
      frame = await this.evaluate<ClickFrame>(clickFrameSource(css, text));
    }
    const read = frame.second;
    const label = `${css} ${text}`.trim();
    if (read.point === null) {
      throw new Error(`Nothing matches ${label}; the element at the centre of the window is ${read.hit ?? 'none'}`);
    }
    if (!read.inside) {
      throw new Error(`The centre of ${label} at ${Math.round(read.point.x)}, ${Math.round(read.point.y)} is ${read.hit === null ? 'not over an element' : `covered by ${read.hit}`}`);
    }
    return read.point;
  }

  async #dragBetween(start: Point, end: Point, beforeRelease?: () => Promise<void>): Promise<void> {
    await this.#mouse('mousePressed', start, HELD);
    try {
      for (let step = 1; step <= DRAG_STEPS; step++) {
        const ratio = step / DRAG_STEPS;
        await this.#mouse('mouseMoved', { x: start.x + (end.x - start.x) * ratio, y: start.y + (end.y - start.y) * ratio }, HELD);
      }
      await beforeRelease?.();
    } finally {
      await this.#mouse('mouseReleased', end, RELEASED);
    }
  }

  async #mouse(type: string, point: Point, buttons?: number): Promise<CdpParams> {
    return this.#cdp.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1, ...(buttons === undefined ? {} : { buttons }) });
  }
}
