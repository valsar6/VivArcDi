import type { BrowserRuntime } from '../../core/browser/BrowserRuntime.js';
import { FrameTask } from '../../core/support/FrameTask.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';
import type { Logger } from '../../core/support/Logger.js';
import { GRADIENT_ATTRIBUTE, PALETTE_ATTRIBUTE } from '../../shared/look/LookMarks.js';
import { UNAVAILABLE, UNKNOWN_CALL } from './bridge/BridgeProtocol.js';
import { READ_COLORS, WINDOW_COLORS_CHANGED, WINDOW_COLORS_CHANNEL } from './bridge/WindowColorsProtocol.js';
import type { WindowColors } from './bridge/WindowColorsProtocol.js';
import { BridgeError } from './BridgeListener.js';
import type { BridgeListener } from './BridgeListener.js';

const WATCHED = ['style', 'class', PALETTE_ATTRIBUTE, GRADIENT_ATTRIBUTE];

/** What the color bridge needs of the window. */
export interface WindowColorsServices {
  readonly document: Document;
  /** The selector of Vivaldi's root, which carries the colors. */
  readonly browser: string;
  readonly runtime: Pick<BrowserRuntime, 'currentWindowId'>;
  readonly logger: Logger;
  readonly timing?: FrameTiming;
}

/**
 * Window side of the color channel: tells the settings page the colors this window wears, and tells it
 * again when they change. It answers only the pages of its own window, because another window may wear
 * other colors, and it watches only while one of them is open.
 */
export class WindowColorsBridge {
  readonly #listener: BridgeListener;
  readonly #services: WindowColorsServices;
  readonly #push: FrameTask;
  #observer: MutationObserver | null = null;
  #sent = '';
  #stopped = false;

  /**
   * @param listener The window's shared listener; the bridge registers the `window-colors` channel on it.
   * @param services What the bridge reads the colors from.
   */
  constructor(listener: BridgeListener, services: WindowColorsServices) {
    this.#listener = listener;
    this.#services = services;
    this.#push = new FrameTask(() => this.#pushChanges(), services.timing);
  }

  /**
   * Registers the channel as soon as the id of the window is known.
   *
   * @returns Resolves when the channel answers, or when the window has no id and it never will.
   */
  public async start(): Promise<void> {
    const { runtime, logger } = this.#services;
    try {
      const windowId = await runtime.currentWindowId();
      if (!this.#stopped) {
        this.#listener.registerForWindow(WINDOW_COLORS_CHANNEL, windowId, {
          answer: ({ call }) => this.#answer(call),
          pagesChanged: (open) => (open === 0 ? this.#rest() : this.#watch()),
        });
      }
    } catch (error) {
      logger.warn('the settings page keeps its neutral colors: this window has no id', error);
    }
  }

  /** Stops watching the window; the listener forgets the channel when it is detached. */
  public stop(): void {
    this.#stopped = true;
    this.#rest();
  }

  #answer(call: string): Promise<WindowColors> {
    if (call !== READ_COLORS) {
      return Promise.reject(new BridgeError(UNKNOWN_CALL, `unknown call "${call}"`));
    }
    const colors = this.#read();
    return colors === null ? Promise.reject(new BridgeError(UNAVAILABLE, 'the window has no colors to read')) : Promise.resolve(colors);
  }

  #watch(): void {
    const browser = this.#browser();
    if (this.#observer !== null || browser === null || this.#stopped) {
      return;
    }
    this.#observer = new MutationObserver(() => this.#push.request());
    this.#observer.observe(browser, { attributes: true, attributeFilter: WATCHED });
    this.#push.request();
  }

  #rest(): void {
    this.#observer?.disconnect();
    this.#observer = null;
    this.#push.cancel();
    this.#sent = '';
  }

  #pushChanges(): void {
    const colors = this.#read();
    const text = JSON.stringify(colors);
    if (colors === null || text === this.#sent) {
      return;
    }
    this.#sent = text;
    this.#listener.sendToWindow(WINDOW_COLORS_CHANNEL, { vivarcdi: WINDOW_COLORS_CHANGED, colors });
  }

  #browser(): Element | null {
    return this.#services.document.querySelector(this.#services.browser);
  }

  #read(): WindowColors | null {
    const browser = this.#browser();
    const style = browser === null ? undefined : this.#services.document.defaultView?.getComputedStyle(browser);
    if (style === undefined) {
      return null;
    }
    const value = (name: string): string => style.getPropertyValue(name).trim();
    return {
      space: value('--vivarcdi-space') || value('--colorBg'),
      ink: value('--vivarcdi-ink') || value('--colorFg'),
      gradient: value('--vivarcdi-gradient'),
      highlight: value('--colorHighlightBg'),
    };
  }
}
