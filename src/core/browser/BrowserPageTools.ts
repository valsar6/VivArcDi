import type { ChromeEvent } from './BrowserTabs.js';

const UNDETERMINED = 'und';
const NO_ERROR = 'no_error';
const UNKNOWN_LANGUAGE = 'unknown_language';

/** Vivaldi translates a page whose language it cannot tell and reports it as this error. */
const isTranslated = (source: string, error: string): boolean =>
  error === NO_ERROR || (source === UNDETERMINED && error === UNKNOWN_LANGUAGE);

export interface LastErrorHost {
  lastError?: { message?: string } | undefined;
}

export interface PageChromeHost {
  runtime?: LastErrorHost | undefined;
}

type PageTranslatedListener = (tabId: number, source: string, target: string, error: string) => void;

type TranslatedChangedListener = (tabId: number, translated: boolean) => void;

export interface TabTranslation {
  revertTranslatePage(tabId: number, callback: (success: boolean) => void): void;
  onPageTranslated?: ChromeEvent<PageTranslatedListener> | undefined;
  onIsPageTranslatedChanged?: ChromeEvent<TranslatedChangedListener> | undefined;
}

export interface VivaldiPageHost {
  utilities?:
    | {
        generateQRCode?:
          | ((data: string, destination: 'dataurl', tabId: number, callback: (result: string) => void) => void)
          | undefined;
      }
    | undefined;
  tabsPrivate?: Partial<TabTranslation> | undefined;
}

/**
 * Turns one callback call of a browser api into a promise.
 *
 * @param runtime `chrome.runtime`, whose `lastError` is read inside the callback.
 * @param call Makes the call with the given callback; what it throws rejects the promise.
 * @returns What the callback receives.
 * @throws {Error} With the message of `lastError`, when the api reports one.
 */
export function answerOf<T>(runtime: LastErrorHost | undefined, call: (callback: (value: T) => void) => void): Promise<T> {
  return new Promise((resolve, reject) => {
    call((value) => {
      const message = runtime?.lastError?.message;
      if (message === undefined) {
        resolve(value);
      } else {
        reject(new Error(message));
      }
    });
  });
}

export class BrowserPageTools {
  #chrome: PageChromeHost | undefined;
  #vivaldi: VivaldiPageHost | undefined;

  /**
   * The QR code and the translation of a page. It is the only place that touches
   * `vivaldi.utilities.generateQRCode` and the translation of `vivaldi.tabsPrivate`.
   *
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @param vivaldiApi The global `vivaldi` object, or undefined where it does not exist.
   */
  constructor(chromeApi: PageChromeHost | undefined, vivaldiApi: VivaldiPageHost | undefined) {
    this.#chrome = chromeApi;
    this.#vivaldi = vivaldiApi;
  }

  /**
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @returns The page tools of the running window, with the global `vivaldi` object.
   */
  public static fromGlobals(chromeApi: object | undefined): BrowserPageTools {
    const { vivaldi } = globalThis as { vivaldi?: VivaldiPageHost };
    return new BrowserPageTools(chromeApi, vivaldi);
  }

  /**
   * @returns Whether Vivaldi can make a QR code.
   */
  public canMakeQrCode(): boolean {
    return this.#vivaldi?.utilities?.generateQRCode !== undefined;
  }

  /**
   * @returns Whether Vivaldi can show the original of a translated page.
   */
  public canTranslate(): boolean {
    return this.#vivaldi?.tabsPrivate?.revertTranslatePage !== undefined;
  }

  /**
   * @param url The address to encode.
   * @param tabId The tab that shows that address.
   * @returns The QR code as a PNG data URL.
   * @throws {Error} When the api is not available or reports an error.
   */
  public qrCode(url: string, tabId: number): Promise<string> {
    return answerOf(this.#chrome?.runtime, (callback) => {
      const utilities = this.#vivaldi?.utilities;
      if (utilities?.generateQRCode === undefined) {
        throw new Error('vivaldi.utilities.generateQRCode is not available');
      }
      utilities.generateQRCode(url, 'dataurl', tabId, callback);
    });
  }

  /**
   * @param tabId Tab id.
   * @returns Whether Vivaldi took the request to show the original page.
   * @throws {Error} When the api is not available or reports an error.
   */
  public revertTranslation(tabId: number): Promise<boolean> {
    return answerOf(this.#chrome?.runtime, (callback) => this.#translation().revertTranslatePage(tabId, callback));
  }

  /**
   * Follows which tabs are translated. Where Vivaldi announces nothing, the listener is never called.
   *
   * @param listener Called with the tab and whether it is translated; `error` is given when a
   * translation failed, and the tab then counts as not translated.
   * @returns A function that removes the listener.
   */
  public onTranslationChanged(listener: (tabId: number, translated: boolean, error?: string) => void): () => void {
    const finished = this.#vivaldi?.tabsPrivate?.onPageTranslated;
    const changed = this.#vivaldi?.tabsPrivate?.onIsPageTranslatedChanged;
    const onFinished: PageTranslatedListener = (tabId, source, _target, error) => {
      if (isTranslated(source, error)) {
        listener(tabId, true);
      } else {
        listener(tabId, false, error);
      }
    };
    const onChanged: TranslatedChangedListener = (tabId, translated) => listener(tabId, translated);
    finished?.addListener(onFinished);
    changed?.addListener(onChanged);
    return () => {
      finished?.removeListener(onFinished);
      changed?.removeListener(onChanged);
    };
  }

  #translation(): TabTranslation {
    if (!this.canTranslate()) {
      throw new Error('the translation api is not available');
    }
    return this.#vivaldi?.tabsPrivate as TabTranslation;
  }
}
