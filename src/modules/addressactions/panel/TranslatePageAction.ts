import type { BrowserPageTools } from '../../../core/browser/BrowserPageTools.js';
import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import type { Logger } from '../../../core/support/Logger.js';
import type { PageAction, PageActionOutcome, PageActionPlace, Unavailable } from './PageAction.js';
import { setPanelDisabled } from './PanelMenu.js';
import { PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from './PanelTexts.js';

const MISSING_API = 'vivaldi.tabsPrivate.translatePage';

/**
 * Which tabs of the window are translated. It outlives the panel: start it with the module, since a
 * translation made before is not known.
 */
export class TranslatedTabs {
  #pageTools: Pick<BrowserPageTools, 'onTranslationChanged'>;
  #tabs: Pick<BrowserTabs, 'onUpdated'>;
  #logger: Logger;
  #ids = new Set<number>();
  #stops: Array<() => void> = [];

  /**
   * @param pageTools Announces the translations and their failures.
   * @param tabs Announces the navigations, which end a translation.
   * @param logger Receives the failures.
   */
  constructor(
    pageTools: Pick<BrowserPageTools, 'onTranslationChanged'>,
    tabs: Pick<BrowserTabs, 'onUpdated'>,
    logger: Logger,
  ) {
    this.#pageTools = pageTools;
    this.#tabs = tabs;
    this.#logger = logger;
  }

  /**
   * Starts following the translations and the navigations.
   */
  public start(): void {
    this.#stops = [
      this.#pageTools.onTranslationChanged((tabId, translated, error) => this.#note(tabId, translated, error)),
      this.#tabs.onUpdated((tabId, change) => {
        if (change.url !== undefined) this.#ids.delete(tabId);
      }),
    ];
  }

  /**
   * Removes the listeners and forgets the tabs.
   */
  public stop(): void {
    this.#stops.forEach((stop) => stop());
    this.#stops = [];
    this.#ids.clear();
  }

  /**
   * @param tabId Tab id.
   * @returns Whether the tab is translated.
   */
  public has(tabId: number): boolean {
    return this.#ids.has(tabId);
  }

  #note(tabId: number, translated: boolean, error: string | undefined): void {
    if (error !== undefined) this.#logger.error(PANEL_LOGS.translationError(error));
    if (translated) {
      this.#ids.add(tabId);
    } else {
      this.#ids.delete(tabId);
    }
  }
}

export interface TranslatePageActionParts {
  pageTools: Pick<
    BrowserPageTools,
    'canTranslate' | 'sourceLanguage' | 'interfaceLanguage' | 'translate' | 'revertTranslation'
  >;
  translated: Pick<TranslatedTabs, 'has'>;
  logger: Logger;
}

export class TranslatePageAction implements PageAction {
  public readonly id = 'translate';
  #parts: TranslatePageActionParts;
  #button: HTMLElement | null = null;

  /**
   * Translates the page into the language of the interface, or shows the original of a translated one.
   *
   * @param parts The page tools and the translated tabs.
   */
  constructor(parts: TranslatePageActionParts) {
    this.#parts = parts;
  }

  /**
   * @param tab The tab of the panel.
   * @returns `Show original` for a translated tab, `Translate` otherwise.
   */
  public label(tab: chrome.tabs.Tab): string {
    return this.#isTranslated(tab) ? PANEL_TEXTS.showOriginal : PANEL_TEXTS.translate;
  }

  /**
   * @returns Why no page can be translated, or null.
   */
  public unavailable(): Unavailable | null {
    return this.#parts.pageTools.canTranslate() ? null : { tooltip: PANEL_REASONS.noApi, missing: MISSING_API };
  }

  /**
   * @param place The button, turned off when Vivaldi refuses.
   */
  public mount({ button }: PageActionPlace): void {
    this.#button = button;
  }

  /**
   * @param tab The tab of the panel.
   * @returns `close` when Vivaldi took the request, `stay` with the button off otherwise. Never rejects.
   */
  public async run(tab: chrome.tabs.Tab): Promise<PageActionOutcome> {
    if (tab.id === undefined) return 'stay';
    try {
      if (await this.#toggle(tab, tab.id)) return 'close';
    } catch (error) {
      this.#parts.logger.error(PANEL_LOGS.translationError((error as Error).message));
    }
    if (this.#button !== null) setPanelDisabled(this.#button, PANEL_REASONS.translationRefused);
    return 'stay';
  }

  async #toggle(tab: chrome.tabs.Tab, tabId: number): Promise<boolean> {
    const { pageTools } = this.#parts;
    if (this.#isTranslated(tab)) return pageTools.revertTranslation(tabId);
    const source = await pageTools.sourceLanguage(tabId);
    return pageTools.translate(tabId, source, pageTools.interfaceLanguage());
  }

  #isTranslated({ id }: chrome.tabs.Tab): boolean {
    return id !== undefined && this.#parts.translated.has(id);
  }
}
