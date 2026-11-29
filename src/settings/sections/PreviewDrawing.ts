import type { PreviewRow, PreviewShape } from '../../modules/settingspage/bridge/WavesProtocol.js';

export const ROW_ATTRIBUTE = 'data-vivarcdi-preview-row';
export const PAGE_ATTRIBUTE = 'data-vivarcdi-preview-page';
export const ITEM_ATTRIBUTE = 'data-vivarcdi-preview-item';

/** Draws a wave preview: the rows above the tab strip, a block for the page area, the rows below. */
export class PreviewDrawing {
  /**
   * @param host Element that receives the drawing.
   * @param shape The measured structure of the wave.
   */
  public draw(host: HTMLElement, shape: PreviewShape): void {
    const document = host.ownerDocument;
    const page = document.createElement('div');
    page.setAttribute(PAGE_ATTRIBUTE, '');
    host.replaceChildren(...shape.before.map((row) => this.#row(document, row)), page, ...shape.after.map((row) => this.#row(document, row)));
  }

  #row(document: Document, row: PreviewRow): HTMLElement {
    const element = document.createElement('div');
    element.setAttribute(ROW_ATTRIBUTE, row.kind);
    element.setAttribute('data-width', row.width);
    if (row.kind !== 'spacer') {
      for (let index = 0; index < row.items; index += 1) {
        const item = document.createElement('span');
        item.setAttribute(ITEM_ATTRIBUTE, '');
        element.append(item);
      }
    }
    return element;
  }
}
