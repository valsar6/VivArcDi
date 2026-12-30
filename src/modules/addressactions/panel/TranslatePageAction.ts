import type { BrowserPageTools } from '../../../core/browser/BrowserPageTools.js';
import type { BrowserTabs } from '../../../core/browser/BrowserTabs.js';
import type { Logger } from '../../../core/support/Logger.js';
import { nativeClick } from '../NativeClick.js';
import type { PageAction, PageActionOutcome, PageActionPlace, Unavailable } from './PageAction.js';
import { setPanelDisabled } from './PanelMenu.js';
import { showPanelReason } from './PanelReason.js';
import { PANEL_LOGS, PANEL_REASONS, PANEL_TEXTS } from './PanelTexts.js';

const MISSING_API = 'vivaldi.tabsPrivate.revertTranslatePage';
const MISSING_BUTTON = 'the native Translate button';

/**
 * Which tabs of the window are translated. It outlives the panel: start it with the module, since a
 * translation made before is not known.
 */
export class TranslatedTabs {
  #pageTools: Pick<BrowserPageTools, 'onTranslationChanged'>;
  #tabs: Pick<BrowserTabs, 'onUpdated'>;
  #logger: Logger;
  #onChange: (() => void) | undefined;
  #ids = new Set<number>();
  #stops: Array<() => void> = [];

  /**
   * @param pageTools Announces the translations and their failures.
   * @param tabs Announces the navigations, which end a translation.
   * @param logger Receives the failures.
   * @param onChange Called once when a tab id is added to or removed from the set.
   */
  constructor(
    pageTools: Pick<BrowserPageTools, 'onTranslationChanged'>,
    tabs: Pick<BrowserTabs, 'onUpdated'>,
    logger: Logger,
    onChange?: () => void,
  ) {
    this.#pageTools = pageTools;
    this.#tabs = tabs;
    this.#logger = logger;
    this.#onChange = onChange;
  }

  /**
   * Starts following the translations and the navigations.
   */
  public start(): void {
    this.#stops = [
      this.#pageTools.onTranslationChanged((tabId, translated, error) => this.#note(tabId, translated, error)),
      this.#tabs.onUpdated((tabId, change) => {
        if (change.url !== undefined && this.#ids.delete(tabId)) this.#onChange?.();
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
    let changed = false;
    if (translated && !this.#ids.has(tabId)) {
      this.#ids.add(tabId);
      changed = true;
    } else if (!translated) {
      changed = this.#ids.delete(tabId);
    }
    if (changed) this.#onChange?.();
  }
}

export interface TranslatePageActionParts {
  pageTools: Pick<BrowserPageTools, 'canTranslate' | 'revertTranslation'>;
  translated: Pick<TranslatedTabs, 'has'>;
  /** Vivaldi's Translate button of the address field, null while it is not drawn. */
  translateButton: () => HTMLElement | null;
  /** Closes the panel, before the dialog opens. */
  close: () => void;
  logger: Logger;
}

export class TranslatePageAction implements PageAction {
  public readonly id = 'translate';
  #parts: TranslatePageActionParts;
  #place: PageActionPlace | null = null;

  /**
   * Opens Vivaldi's translate dialog, or shows the original of a translated page.
   *
   * @param parts The page tools, the translated tabs, the native button and the panel.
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
    if (!this.#parts.pageTools.canTranslate()) {
      return { tooltip: PANEL_REASONS.noApi, missing: MISSING_API };
    }
    return this.#parts.translateButton() === null
      ? { tooltip: PANEL_REASONS.noTranslateButton, missing: MISSING_BUTTON }
      : null;
  }

  /**
   * @param place The button, turned off when Vivaldi refuses.
   */
  public mount(place: PageActionPlace): void {
    this.#place = place;
  }

  /**
   * @param tab The tab of the panel.
   * @returns `close` when Vivaldi reverted the page, `stay` otherwise. Never rejects.
   */
  public async run(tab: chrome.tabs.Tab): Promise<PageActionOutcome> {
    if (tab.id === undefined) return 'stay';
    if (this.#isTranslated(tab)) return this.#revert(tab.id);
    const native = this.#parts.translateButton();
    if (native === null) return 'stay';
    this.#parts.close();
    nativeClick(native);
    return 'stay';
  }

  async #revert(tabId: number): Promise<PageActionOutcome> {
    try {
      if (await this.#parts.pageTools.revertTranslation(tabId)) return 'close';
    } catch (error) {
      this.#parts.logger.error(PANEL_LOGS.revertError((error as Error).message));
    }
    this.#refuse();
    return 'stay';
  }

  #refuse(): void {
    if (this.#place === null) return;
    const { button, slot } = this.#place;
    setPanelDisabled(button, PANEL_REASONS.revertRefused);
    showPanelReason(button, PANEL_REASONS.revertRefused, slot);
  }

  #isTranslated({ id }: chrome.tabs.Tab): boolean {
    return id !== undefined && this.#parts.translated.has(id);
  }
}
