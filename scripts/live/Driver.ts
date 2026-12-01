import { setTimeout as sleep } from 'node:timers/promises';
import type { CdpConnection, CdpParams } from './cdp/CdpConnection.js';

export interface Point {
  x: number;
  y: number;
}

export type Modifier = 'Alt' | 'Control' | 'Meta' | 'Shift';

const MODIFIER_BITS: Record<Modifier, number> = { Alt: 1, Control: 2, Meta: 4, Shift: 8 };
const WAIT_MS = 10_000;
const POLL_MS = 100;
const DRAG_STEPS = 8;

const UNSAFE_JS_SOURCE_CHARS: Record<string, string> = {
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

const escapeForJavaScriptSource = (value: string): string =>
  value.replace(/[<>\/\\\b\f\n\r\t\0\u2028\u2029]/g, (char) => UNSAFE_JS_SOURCE_CHARS[char] ?? char);

export const quoteForJavaScriptSource = (value: string): string => escapeForJavaScriptSource(JSON.stringify(value));

interface KeyDefinition {
  code: string;
  virtualKeyCode: number;
  text?: string;
}

const PUNCTUATION_KEYS: Readonly<Record<string, KeyDefinition>> = {
  ',': { code: 'Comma', virtualKeyCode: 188 },
  '.': { code: 'Period', virtualKeyCode: 190 },
  ';': { code: 'Semicolon', virtualKeyCode: 186 },
  '/': { code: 'Slash', virtualKeyCode: 191 },
  '[': { code: 'BracketLeft', virtualKeyCode: 219 },
  ']': { code: 'BracketRight', virtualKeyCode: 221 },
  '\\': { code: 'Backslash', virtualKeyCode: 220 },
  "'": { code: 'Quote', virtualKeyCode: 222 },
  '`': { code: 'Backquote', virtualKeyCode: 192 },
  '-': { code: 'Minus', virtualKeyCode: 189 },
  '=': { code: 'Equal', virtualKeyCode: 187 },
};

const NAMED_KEYS: Readonly<Record<string, KeyDefinition>> = {
  Enter: { code: 'Enter', virtualKeyCode: 13, text: '\r' },
  Tab: { code: 'Tab', virtualKeyCode: 9 },
  Escape: { code: 'Escape', virtualKeyCode: 27 },
  Backspace: { code: 'Backspace', virtualKeyCode: 8 },
  Delete: { code: 'Delete', virtualKeyCode: 46 },
  Home: { code: 'Home', virtualKeyCode: 36 },
  End: { code: 'End', virtualKeyCode: 35 },
  PageUp: { code: 'PageUp', virtualKeyCode: 33 },
  PageDown: { code: 'PageDown', virtualKeyCode: 34 },
  ArrowLeft: { code: 'ArrowLeft', virtualKeyCode: 37 },
  ArrowUp: { code: 'ArrowUp', virtualKeyCode: 38 },
  ArrowRight: { code: 'ArrowRight', virtualKeyCode: 39 },
  ArrowDown: { code: 'ArrowDown', virtualKeyCode: 40 },
  ' ': { code: 'Space', virtualKeyCode: 32, text: ' ' },
};

/**
 * @param key Key name, e.g. `Enter`, or one character, e.g. `t`.
 * @returns The physical code, the virtual key code and the text of the key.
 * @throws {Error} When the driver has no definition for a named key.
 */
function keyDefinition(key: string): KeyDefinition {
  const named = NAMED_KEYS[key];
  if (named !== undefined) {
    return named;
  }
  if (key.length !== 1) {
    throw new Error(`The key ${JSON.stringify(key)} has no definition in the driver`);
  }
  const punctuation = PUNCTUATION_KEYS[key];
  if (punctuation !== undefined) {
    return { ...punctuation, text: key };
  }
  const upper = key.toUpperCase();
  const code = /^[0-9]$/.test(key) ? `Digit${key}` : `Key${upper}`;
  return { code, virtualKeyCode: upper.charCodeAt(0), text: key };
}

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

  /**
   * The API scenarios use to act on window.html; it hides the protocol.
   *
   * @param cdp Connection to window.html.
   * @param selectors The selector catalog of the running Vivaldi version.
   * @param tabs Opens the debugging target of a page tab, for the scenarios that act inside one.
   */
  constructor(cdp: CdpConnection, selectors: Record<string, string>, tabs: TabTargets = NO_TABS) {
    this.#cdp = cdp;
    this.#selectors = selectors;
    this.#tabs = tabs;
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
    return Driver.#evaluateOn<T>(this.#cdp, expression);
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
    while (!(await this.evaluate<boolean>(`(async () => Boolean(await (${expression})))()`))) {
      if (Date.now() > deadline) {
        throw new Error(`Timed out waiting for ${expression}`);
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
   * Clicks the centre of an element with the left mouse button, as a person would.
   *
   * @param css CSS selector.
   * @param text Text the element must contain, to pick one of several matches.
   */
  public async click(css: string, text = ''): Promise<void> {
    const point = await this.centre(css, text);
    await this.#mouse('mouseMoved', point);
    await this.#mouse('mousePressed', point);
    await this.#mouse('mouseReleased', point);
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
    const start = await this.centre(from);
    const end = await this.centre(to);
    await this.#mouse('mousePressed', start);
    for (let step = 1; step <= DRAG_STEPS; step++) {
      const ratio = step / DRAG_STEPS;
      await this.#mouse('mouseMoved', { x: start.x + (end.x - start.x) * ratio, y: start.y + (end.y - start.y) * ratio });
    }
    await this.#mouse('mouseReleased', end);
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
    const bits = modifiers.reduce((sum, modifier) => sum | MODIFIER_BITS[modifier], 0);
    const { code, virtualKeyCode, text } = keyDefinition(key);
    const common = { key, code, windowsVirtualKeyCode: virtualKeyCode, nativeVirtualKeyCode: virtualKeyCode, modifiers: bits };
    await this.#cdp.send('Input.dispatchKeyEvent', {
      type: text === undefined ? 'rawKeyDown' : 'keyDown',
      ...common,
      ...(text === undefined ? {} : { text, unmodifiedText: text }),
    });
    await this.#cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...common });
  }

  /**
   * @param key Key in `chrome.storage.local`.
   * @returns Its value, or undefined.
   */
  public async storage<T>(key: string): Promise<T | undefined> {
    const name = JSON.stringify(key);
    return this.evaluate<T | undefined>(`chrome.storage.local.get(${name}).then((items) => items[${name}])`);
  }

  /**
   * Returns to the first workspace with a single tab: activates the oldest tab and closes the others.
   */
  public async reset(): Promise<void> {
    await this.evaluate(`(async () => {
      const tabs = (await chrome.tabs.query({ currentWindow: true })).sort((a, b) => a.id - b.id);
      const [first, ...others] = tabs;
      await chrome.tabs.update(first.id, { active: true });
      await chrome.tabs.remove(others.map((tab) => tab.id));
    })()`);
  }

  /**
   * @returns A PNG of window.html as it looks now.
   */
  public async screenshot(): Promise<Buffer> {
    const { data } = await this.#cdp.send('Page.captureScreenshot', { format: 'png' });
    return Buffer.from(String(data), 'base64');
  }

  static async #evaluateOn<T>(cdp: CdpConnection, expression: string): Promise<T> {
    const reply = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    const thrown = reply['exceptionDetails'] as { exception?: { description?: string }; text?: string } | undefined;
    if (thrown !== undefined) {
      throw new Error(thrown.exception?.description ?? thrown.text ?? 'The expression threw');
    }
    return (reply['result'] as { value?: T } | undefined)?.value as T;
  }

  async #mouse(type: string, point: Point): Promise<CdpParams> {
    return this.#cdp.send('Input.dispatchMouseEvent', { type, ...point, button: 'left', clickCount: 1 });
  }
}
