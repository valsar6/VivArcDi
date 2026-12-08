const UNKNOWN_SOURCE = "auto";
const UNDETERMINED = "und";
const NO_ERROR = "no_error";
const UNKNOWN_LANGUAGE = "unknown_language";
const isTranslated = (source, error) => error === NO_ERROR || source === UNDETERMINED && error === UNKNOWN_LANGUAGE;
function answerOf(runtime, call) {
  return new Promise((resolve, reject) => {
    call((value) => {
      const message = runtime?.lastError?.message;
      if (message === void 0) {
        resolve(value);
      } else {
        reject(new Error(message));
      }
    });
  });
}
class BrowserPageTools {
  #chrome;
  #vivaldi;
  /**
   * The QR code and the translation of a page. It is the only place that touches
   * `vivaldi.utilities.generateQRCode` and the translation of `vivaldi.tabsPrivate`.
   *
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @param vivaldiApi The global `vivaldi` object, or undefined where it does not exist.
   */
  constructor(chromeApi, vivaldiApi) {
    this.#chrome = chromeApi;
    this.#vivaldi = vivaldiApi;
  }
  /**
   * @param chromeApi The global `chrome` object, or undefined where it does not exist.
   * @returns The page tools of the running window, with the global `vivaldi` object.
   */
  static fromGlobals(chromeApi) {
    const { vivaldi } = globalThis;
    return new BrowserPageTools(chromeApi, vivaldi);
  }
  /**
   * @returns Whether Vivaldi can make a QR code.
   */
  canMakeQrCode() {
    return this.#vivaldi?.utilities?.generateQRCode !== void 0;
  }
  /**
   * @returns Whether a page can be translated and reverted, and the interface language is known.
   */
  canTranslate() {
    const tabs = this.#vivaldi?.tabsPrivate;
    return tabs?.translatePage !== void 0 && tabs.revertTranslatePage !== void 0 && this.#chrome?.i18n !== void 0;
  }
  /**
   * @param url The address to encode.
   * @param tabId The tab that shows that address.
   * @returns The QR code as a PNG data URL.
   * @throws {Error} When the api is not available or reports an error.
   */
  qrCode(url, tabId) {
    return answerOf(this.#chrome?.runtime, (callback) => {
      const utilities = this.#vivaldi?.utilities;
      if (utilities?.generateQRCode === void 0) {
        throw new Error("vivaldi.utilities.generateQRCode is not available");
      }
      utilities.generateQRCode(url, "dataurl", tabId, callback);
    });
  }
  /**
   * @returns The language of Vivaldi's interface, such as `en-US`.
   * @throws {Error} When `chrome.i18n` is not available.
   */
  interfaceLanguage() {
    const i18n = this.#chrome?.i18n;
    if (i18n === void 0) {
      throw new Error("chrome.i18n is not available");
    }
    return i18n.getUILanguage();
  }
  /**
   * @param tabId Tab id.
   * @returns The detected language of the page, or `auto` when it cannot be told. Never rejects.
   */
  async sourceLanguage(tabId) {
    try {
      const language = await answerOf(this.#chrome?.runtime, (callback) => {
        const tabs = this.#chrome?.tabs;
        if (tabs?.detectLanguage === void 0) {
          callback(void 0);
        } else {
          tabs.detectLanguage(tabId, callback);
        }
      });
      return language === void 0 || language === "" || language === UNDETERMINED ? UNKNOWN_SOURCE : language;
    } catch {
      return UNKNOWN_SOURCE;
    }
  }
  /**
   * @param tabId Tab id.
   * @param source The language of the page, or `auto`.
   * @param target The language wanted.
   * @returns Whether Vivaldi took the request; the outcome arrives through `onTranslationChanged`.
   * @throws {Error} When the api is not available or reports an error.
   */
  translate(tabId, source, target) {
    return answerOf(this.#chrome?.runtime, (callback) => this.#translation().translatePage(tabId, source, target, callback));
  }
  /**
   * @param tabId Tab id.
   * @returns Whether Vivaldi took the request to show the original page.
   * @throws {Error} When the api is not available or reports an error.
   */
  revertTranslation(tabId) {
    return answerOf(this.#chrome?.runtime, (callback) => this.#translation().revertTranslatePage(tabId, callback));
  }
  /**
   * Follows which tabs are translated. Where Vivaldi announces nothing, the listener is never called.
   *
   * @param listener Called with the tab and whether it is translated; `error` is given when a
   * translation failed, and the tab then counts as not translated.
   * @returns A function that removes the listener.
   */
  onTranslationChanged(listener) {
    const finished = this.#vivaldi?.tabsPrivate?.onPageTranslated;
    const changed = this.#vivaldi?.tabsPrivate?.onIsPageTranslatedChanged;
    const onFinished = (tabId, source, _target, error) => {
      if (isTranslated(source, error)) {
        listener(tabId, true);
      } else {
        listener(tabId, false, error);
      }
    };
    const onChanged = (tabId, translated) => listener(tabId, translated);
    finished?.addListener(onFinished);
    changed?.addListener(onChanged);
    return () => {
      finished?.removeListener(onFinished);
      changed?.removeListener(onChanged);
    };
  }
  #translation() {
    if (!this.canTranslate()) {
      throw new Error("the translation api is not available");
    }
    return this.#vivaldi?.tabsPrivate;
  }
}
export {
  BrowserPageTools,
  answerOf
};
