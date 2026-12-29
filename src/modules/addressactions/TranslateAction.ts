import type { BrowserPageTools } from '../../core/browser/BrowserPageTools.js';
import type { Logger } from '../../core/support/Logger.js';
import type { AddressAction } from './AddressAction.js';
import { AddressIcons } from './AddressIcons.js';
import { nativeClick } from './NativeClick.js';
import { PANEL_LOGS, PANEL_TEXTS } from './panel/PanelTexts.js';
import type { TranslatedTabs } from './panel/TranslatePageAction.js';

export interface TranslateActionParts {
  activeTab: () => chrome.tabs.Tab | undefined;
  pageTools: Pick<BrowserPageTools, 'canTranslate' | 'revertTranslation'>;
  translated: Pick<TranslatedTabs, 'has'>;
  translateButton: () => HTMLElement | null;
  closeAddress: () => void;
  logger: Logger;
}

export class TranslateAction implements AddressAction {
  public readonly id = 'translate';
  public readonly icon = AddressIcons.translate;
  public readonly needsAddress = false;
  #parts: TranslateActionParts;

  /**
   * @param parts The active tab, the page tools, the translated tabs and Vivaldi's Translate button.
   */
  constructor(parts: TranslateActionParts) {
    this.#parts = parts;
  }

  public get label(): string {
    return this.#translated() ? PANEL_TEXTS.showOriginal : PANEL_TEXTS.translate;
  }

  public get attributes(): Readonly<Record<string, string>> | undefined {
    return this.#translated() ? { 'aria-pressed': 'true' } : undefined;
  }

  public async run(): Promise<void> {
    const tab = this.#parts.activeTab();
    if (tab?.id === undefined) return;
    if (this.#parts.translated.has(tab.id)) {
      this.#parts.closeAddress();
      try {
        await this.#parts.pageTools.revertTranslation(tab.id);
      } catch (error) {
        this.#parts.logger.error(PANEL_LOGS.revertError((error as Error).message));
      }
      return;
    }
    const native = this.#parts.translateButton();
    if (native === null) return;
    this.#parts.closeAddress();
    nativeClick(native);
  }

  #translated(): boolean {
    const id = this.#parts.activeTab()?.id;
    return id !== undefined && this.#parts.translated.has(id);
  }
}
