import type { BrowserPageTools } from '../../../core/browser/BrowserPageTools.js';
import type { Logger } from '../../../core/support/Logger.js';
import type { PageAction, PageActionOutcome, PageActionPlace, Unavailable } from './PageAction.js';
import { panelButton, setPanelDisabled } from './PanelMenu.js';
import { PANEL_REASONS, PANEL_TEXTS } from './PanelTexts.js';

const BOX_ATTRIBUTE = 'data-vivarcdi-qr';
const COPY_ATTRIBUTE = 'data-vivarcdi-qr-copy';
const IMAGE_TYPE = 'image/png';
const MISSING_API = 'vivaldi.utilities.generateQRCode';
const QR_FAILED = 'could not make the QR code';
const COPY_FAILED = 'could not copy the QR code image';

export interface QrCodePageActionParts {
  document: Document;
  pageTools: Pick<BrowserPageTools, 'canMakeQrCode' | 'qrCode'>;
  /** The interface's clipboard, or undefined where it does not exist. */
  clipboard: Pick<Clipboard, 'write'> | undefined;
  /** The `ClipboardItem` of the window, or undefined where it does not exist. */
  clipboardItem: typeof ClipboardItem | undefined;
  logger: Logger;
}

function pngOf(dataUrl: string): Blob {
  const bytes = atob(dataUrl.slice(dataUrl.indexOf(',') + 1));
  return new Blob([Uint8Array.from(bytes, (byte) => byte.charCodeAt(0))], { type: IMAGE_TYPE });
}

export class QrCodePageAction implements PageAction {
  public readonly id = 'qr';
  #parts: QrCodePageActionParts;
  #slot: HTMLElement | null = null;
  #box: HTMLElement | null = null;

  /**
   * Shows the QR code of the page under the row, with a button that copies the image.
   *
   * @param parts The page tools and the clipboard.
   */
  constructor(parts: QrCodePageActionParts) {
    this.#parts = parts;
  }

  /**
   * @returns The name of the button.
   */
  public label(): string {
    return PANEL_TEXTS.qrCode;
  }

  /**
   * @returns Why no QR code can be made, or null.
   */
  public unavailable(): Unavailable | null {
    return this.#parts.pageTools.canMakeQrCode() ? null : { tooltip: PANEL_REASONS.noApi, missing: MISSING_API };
  }

  /**
   * @param place Where the code is shown.
   */
  public mount({ slot }: PageActionPlace): void {
    this.#slot = slot;
  }

  /**
   * Forgets the section, so that a late code is not drawn.
   */
  public unmount(): void {
    this.#slot = null;
  }

  /**
   * @param tab The tab of the panel.
   * @returns `stay`: the panel shows the code. Never rejects.
   */
  public async run(tab: chrome.tabs.Tab): Promise<PageActionOutcome> {
    if (tab.id === undefined) return 'stay';
    try {
      this.#show(await this.#parts.pageTools.qrCode(tab.url || tab.pendingUrl || '', tab.id));
    } catch (error) {
      this.#parts.logger.error(QR_FAILED, error);
    }
    return 'stay';
  }

  #show(dataUrl: string): void {
    if (this.#slot === null) return;
    const { document } = this.#parts;
    const box = document.createElement('div');
    box.setAttribute(BOX_ATTRIBUTE, '');
    const image = document.createElement('img');
    image.setAttribute('src', dataUrl);
    image.setAttribute('alt', PANEL_TEXTS.qrCode);
    box.append(image, this.#copyButton(dataUrl));
    this.#box?.remove();
    this.#box = box;
    this.#slot.append(box);
  }

  #copyButton(dataUrl: string): HTMLElement {
    const { document, clipboard, clipboardItem } = this.#parts;
    const copy = panelButton(document, PANEL_TEXTS.copyImage, () => void this.#copy(dataUrl));
    copy.setAttribute(COPY_ATTRIBUTE, '');
    copy.textContent = PANEL_TEXTS.copyImage;
    if (clipboard === undefined || clipboardItem === undefined) setPanelDisabled(copy, PANEL_REASONS.noApi);
    return copy;
  }

  async #copy(dataUrl: string): Promise<void> {
    const { clipboard, clipboardItem: Item, logger } = this.#parts;
    if (clipboard === undefined || Item === undefined) return;
    try {
      await clipboard.write([new Item({ [IMAGE_TYPE]: pngOf(dataUrl) })]);
    } catch (error) {
      logger.error(COPY_FAILED, error);
    }
  }
}
