import { setTimeout as sleep } from 'node:timers/promises';
import type { Driver } from './Driver.js';
import { quoteForJavaScriptSource } from './JavaScriptSource.js';

const objectSource = (change: Record<string, string | number>): string =>
  `{${Object.entries(change)
    .map(([key, value]) => `${quoteForJavaScriptSource(key)}:${typeof value === 'string' ? quoteForJavaScriptSource(value) : String(value)}`)
    .join(',')}}`;

export interface WindowSize {
  width: number;
  height: number;
}

export interface WindowGeometry {
  inner: WindowSize;
  outer: WindowSize;
  browser: number[] | null;
}

export interface LabWindowControl {
  pin(): Promise<boolean>;
  inner(): Promise<WindowSize>;
  describe(): Promise<string>;
}

/**
 * The size the lab pins the Vivaldi window to, which the scenarios assume.
 */
export const LAB_WINDOW_SIZE: Readonly<WindowSize> = { width: 1260, height: 1004 };

/**
 * How long the lab waits for window.html to take the pinned size.
 */
export const WINDOW_PIN_WAIT_MS = 15_000;

const POLL_MS = 100;
const NO_ELEMENT = /not over an element/;

function frameDelta(geometry: WindowGeometry): WindowSize {
  return {
    width: Math.max(0, geometry.outer.width - geometry.inner.width),
    height: Math.max(0, geometry.outer.height - geometry.inner.height),
  };
}

/**
 * @param detail The detail of a check result.
 * @returns Whether the driver reported a click point that no element covers.
 */
export function isNoElementFailure(detail: string): boolean {
  return NO_ELEMENT.test(detail);
}

export class LabWindow implements LabWindowControl {
  #driver: Driver;
  #size: WindowSize;
  #waitMs: number;

  /**
   * The browser window of the lab: fixed to one size so that the layout never depends on the screen.
   *
   * @param driver The lab driver, which evaluates in window.html.
   * @param size The size the window is pinned to.
   * @param waitMs How long to wait for window.html to take that size.
   */
  constructor(driver: Driver, size: WindowSize = LAB_WINDOW_SIZE, waitMs = WINDOW_PIN_WAIT_MS) {
    this.#driver = driver;
    this.#size = size;
    this.#waitMs = waitMs;
  }

  /**
   * @param geometry A reading of the window.
   * @param size The wanted size.
   * @returns Whether the page area of window.html has exactly that size.
   */
  public static matches(geometry: WindowGeometry, size: WindowSize): boolean {
    return geometry.inner.width === size.width && geometry.inner.height === size.height;
  }

  /**
   * @param geometry A reading of the window.
   * @returns One line for the report: inner and outer size and the rectangle of #browser.
   */
  public static words(geometry: WindowGeometry): string {
    const { inner, outer, browser } = geometry;
    const [x, y, width, height] = browser ?? [];
    const rect = browser === null ? 'missing' : `x=${x} y=${y} ${width}x${height}`;
    return `inner ${inner.width}x${inner.height}, outer ${outer.width}x${outer.height}, #browser ${rect}`;
  }

  /**
   * Sets the window to the pinned size in normal state and waits until window.html measures it. When the
   * window has a frame, a second update asks for the frame more so that the page area still has the size.
   * A screen smaller than the size keeps the window smaller, which is reported by the return value.
   *
   * @returns Whether window.html measures exactly the pinned size.
   * @throws {Error} When window.html stays larger than the size in some direction; the message gives the last reading.
   */
  public async pin(): Promise<boolean> {
    await this.#update({ state: 'normal' });
    await this.#update({ state: 'normal', ...this.#size });
    const frame = frameDelta(await this.#read());
    if (frame.width > 0 || frame.height > 0) {
      const outer = { width: this.#size.width + frame.width, height: this.#size.height + frame.height };
      await this.#update({ state: 'normal', ...outer });
    }
    return this.#waitForSize();
  }

  async #waitForSize(): Promise<boolean> {
    const deadline = Date.now() + this.#waitMs;
    let geometry = await this.#read();
    while (!LabWindow.matches(geometry, this.#size)) {
      if (Date.now() > deadline) {
        if (geometry.inner.width > this.#size.width || geometry.inner.height > this.#size.height) {
          throw new Error(`The window did not shrink to ${this.#size.width}x${this.#size.height}: ${LabWindow.words(geometry)}`);
        }
        return false;
      }
      await sleep(POLL_MS);
      geometry = await this.#read();
    }
    return true;
  }

  /**
   * @returns The inner size of the window now.
   */
  public async inner(): Promise<WindowSize> {
    return (await this.#read()).inner;
  }

  /**
   * @returns The reading of the window in words, or the reason it could not be read.
   */
  public async describe(): Promise<string> {
    try {
      return LabWindow.words(await this.#read());
    } catch (error) {
      return `unreadable (${error instanceof Error ? error.message : String(error)})`;
    }
  }

  async #update(change: Record<string, string | number>): Promise<void> {
    await this.#driver.evaluate(
      `new Promise((resolve) => chrome.windows.getCurrent((win) => chrome.windows.update(win.id, ${objectSource(change)}, () => resolve(true))))`,
    );
  }

  async #read(): Promise<WindowGeometry> {
    return this.#driver.evaluate<WindowGeometry>(`(() => {
      const box = document.querySelector(${quoteForJavaScriptSource(this.#driver.selector('browser'))})?.getBoundingClientRect();
      return {
        inner: { width: innerWidth, height: innerHeight },
        outer: { width: outerWidth, height: outerHeight },
        browser: box ? [box.x, box.y, box.width, box.height].map(Math.round) : null,
      };
    })()`);
  }
}
