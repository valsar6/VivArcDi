import { panelButton, setPanelDisabled } from "./PanelMenu.js";
import { showPanelReason } from "./PanelReason.js";
import { PANEL_FAILURES, PANEL_REASONS, PANEL_TEXTS } from "./PanelTexts.js";
const BOX_ATTRIBUTE = "data-vivarcdi-qr";
const COPY_ATTRIBUTE = "data-vivarcdi-qr-copy";
const IMAGE_TYPE = "image/png";
const MISSING_API = "vivaldi.utilities.generateQRCode";
const QR_FAILED = "could not make the QR code";
const COPY_FAILED = "could not copy the QR code image";
function pngOf(dataUrl) {
  const bytes = atob(dataUrl.slice(dataUrl.indexOf(",") + 1));
  return new Blob([Uint8Array.from(bytes, (byte) => byte.charCodeAt(0))], { type: IMAGE_TYPE });
}
class QrCodePageAction {
  id = "qr";
  #parts;
  #slot = null;
  #button = null;
  #box = null;
  /**
   * Shows the QR code of the page under the row, with a button that copies the image.
   *
   * @param parts The page tools and the clipboard.
   */
  constructor(parts) {
    this.#parts = parts;
  }
  /**
   * @returns The name of the button.
   */
  label() {
    return PANEL_TEXTS.qrCode;
  }
  /**
   * @returns Why no QR code can be made, or null.
   */
  unavailable() {
    return this.#parts.pageTools.canMakeQrCode() ? null : { tooltip: PANEL_REASONS.noApi, missing: MISSING_API };
  }
  /**
   * @param place Where the code is shown.
   */
  mount({ button, slot }) {
    this.#button = button;
    this.#slot = slot;
  }
  /**
   * @returns Whether the code was shown; it is closed and its button focused.
   */
  dismiss() {
    if (this.#box === null) return false;
    this.#close();
    this.#button?.focus();
    return true;
  }
  /**
   * Forgets the section, so that a late code is not drawn.
   */
  unmount() {
    this.#slot = null;
  }
  /**
   * @param tab The tab of the panel.
   * @returns `stay`: the panel shows the code, or no longer does when it did. Never rejects.
   */
  async run(tab) {
    if (this.dismiss() || tab.id === void 0) return "stay";
    try {
      this.#show(await this.#parts.pageTools.qrCode(tab.url || tab.pendingUrl || "", tab.id));
      this.#parts.status.clear();
    } catch (error) {
      this.#parts.logger.error(QR_FAILED, error);
      this.#parts.status.say(PANEL_FAILURES.qrCode);
    }
    return "stay";
  }
  #show(dataUrl) {
    if (this.#slot === null) return;
    const { document } = this.#parts;
    const box = document.createElement("div");
    box.setAttribute(BOX_ATTRIBUTE, "");
    const image = document.createElement("img");
    image.setAttribute("src", dataUrl);
    image.setAttribute("alt", PANEL_TEXTS.qrCode);
    box.append(image);
    this.#addCopyButton(box, dataUrl);
    this.#close();
    this.#box = box;
    this.#slot.append(box);
  }
  #close() {
    this.#box?.remove();
    this.#box = null;
  }
  #addCopyButton(box, dataUrl) {
    const { document, clipboard, clipboardItem } = this.#parts;
    const copy = panelButton(document, PANEL_TEXTS.copyImage, () => void this.#copy(copy, dataUrl));
    copy.setAttribute(COPY_ATTRIBUTE, "");
    copy.textContent = PANEL_TEXTS.copyImage;
    box.append(copy);
    if (clipboard === void 0 || clipboardItem === void 0) {
      setPanelDisabled(copy, PANEL_REASONS.noApi);
      showPanelReason(copy, PANEL_REASONS.noApi, box);
    }
  }
  async #copy(button, dataUrl) {
    const { clipboard, clipboardItem: Item, status, logger } = this.#parts;
    if (clipboard === void 0 || Item === void 0) return;
    try {
      await clipboard.write([new Item({ [IMAGE_TYPE]: pngOf(dataUrl) })]);
      status.clear();
      button.textContent = PANEL_TEXTS.copied;
      button.setAttribute("aria-label", PANEL_TEXTS.copied);
    } catch (error) {
      logger.error(COPY_FAILED, error);
      status.say(PANEL_FAILURES.copyImage);
    }
  }
}
export {
  QrCodePageAction
};
