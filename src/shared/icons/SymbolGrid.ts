import { LabelIcon } from './LabelIcon.js';
import { button, CELL_ATTRIBUTE, GRID_ATTRIBUTE, make } from './PickerDom.js';
import type { Choose } from './PickerDom.js';

export interface GridSymbol {
  id: string;
  label: string;
  path: string;
}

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
    grid.append(
      ...symbols.map(({ id, label, path }) => {
        const cell = button(document, label, { [CELL_ATTRIBUTE]: id }, () => choose({ icon: { symbol: id } }));
        cell.append(LabelIcon.glyph(document, path));
        return cell;
      }),
    );
    return grid;
  }
}
