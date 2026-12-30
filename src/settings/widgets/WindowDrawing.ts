import { ITEM_ATTRIBUTE, ROW_ATTRIBUTE } from '../../modules/settingspage/bridge/PreviewDrawing.js';
import type { PreviewRow, PreviewShape } from '../../modules/settingspage/bridge/WavesProtocol.js';
import { Palettes } from '../../shared/look/Palettes.js';
import type { Palette } from '../../shared/look/Palettes.js';

export const WINDOW_ATTRIBUTE = 'data-vivarcdi-window';
export const BAR_ATTRIBUTE = 'data-vivarcdi-window-bar';
export const FAVORITES_ATTRIBUTE = 'data-vivarcdi-window-favorites';
export const TABS_ATTRIBUTE = 'data-vivarcdi-window-tabs';
export const PAGE_ATTRIBUTE = 'data-vivarcdi-window-page';

const FAVORITES = 4;
const TABS = 4;
const LINES = 5;

/** What a drawing shows. */
export interface WindowPicture {
  /** The colors of the window; without them it has those of the settings page. */
  readonly colors?: Pick<Palette, 'space' | 'gradient' | 'pill' | 'ink'>;
  /** The rows of buttons above and below the tabs. */
  readonly rows: PreviewShape;
  /** The website in the window; without it the website is light or dark as the settings page. */
  readonly page?: 'light' | 'dark' | 'both';
}

/** Draws a small Vivaldi window: a tab bar with buttons, favorites and tabs, and a page. */
export class WindowDrawing {
  /**
   * Replaces what the element holds with the drawing, which assistive technology skips.
   *
   * @param host Element that receives the drawing.
   * @param picture What to draw.
   */
  public static draw(host: HTMLElement, { colors, rows, page }: WindowPicture): void {
    const make = (mark: string, value = '', children: readonly HTMLElement[] = []): HTMLElement => {
      const element = host.ownerDocument.createElement('div');
      element.setAttribute(mark, value);
      element.append(...children);
      return element;
    };
    const blanks = (count: number): HTMLElement[] => Array.from({ length: count }, () => host.ownerDocument.createElement('span'));
    const buttons = ({ kind, width, items }: PreviewRow): HTMLElement => {
      const row = make(ROW_ATTRIBUTE, kind, kind === 'spacer' ? [] : blanks(items));
      Array.from(row.children).forEach((item) => item.setAttribute(ITEM_ATTRIBUTE, ''));
      row.setAttribute('data-width', width);
      return row;
    };
    const bar = make(BAR_ATTRIBUTE, '', [
      ...rows.before.map(buttons),
      make(FAVORITES_ATTRIBUTE, '', blanks(FAVORITES)),
      make(TABS_ATTRIBUTE, '', blanks(TABS)),
      ...rows.after.map(buttons),
    ]);
    const drawing = make(WINDOW_ATTRIBUTE, '', [bar, make(PAGE_ATTRIBUTE, page ?? '', blanks(LINES))]);
    drawing.setAttribute('aria-hidden', 'true');
    if (colors !== undefined) {
      drawing.style.setProperty('--window-ground', colors.gradient === undefined ? colors.space : Palettes.css(colors.gradient));
      drawing.style.setProperty('--window-pill', colors.pill);
      drawing.style.setProperty('--window-ink', colors.ink);
    }
    host.replaceChildren(drawing);
  }
}
