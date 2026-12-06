import { LabelIcon } from './LabelIcon.js';
import { button, CELL_ATTRIBUTE, GRID_ATTRIBUTE, make } from './PickerDom.js';
import type { Choose } from './PickerDom.js';

export interface GridSymbol {
  id: string;
  label: string;
  path: string;
  group?: string;
}

export const HEADING_ATTRIBUTE = 'data-vivarcdi-picker-heading';

export class SymbolGrid {
  /**
   * Builds the grid of the `Icons` tab: one button for each symbol.
   *
   * @param document The browser window document.
   * @param symbols The symbols to draw, in order.
   * @param choose Called with `{ icon: { symbol } }` when a button is pressed.
   * @returns The grid element.
   */
  public static create(document: Document, symbols: readonly GridSymbol[], choose: Choose): HTMLElement {
    const grid = make(document, 'div', { [GRID_ATTRIBUTE]: 'icons' });
    let group: string | undefined;
    symbols.forEach(({ id, label, path, group: next }) => {
      if (next !== undefined && next !== group) {
        grid.append(Object.assign(make(document, 'div', { [HEADING_ATTRIBUTE]: '' }), { textContent: next }));
      }
      group = next;
      const cell = button(document, label, { [CELL_ATTRIBUTE]: id }, () => choose({ icon: { symbol: id } }));
      cell.append(LabelIcon.glyph(document, path));
      grid.append(cell);
    });
    return grid;
  }
}
