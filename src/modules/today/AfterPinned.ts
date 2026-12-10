import { TILES_ATTRIBUTE } from '../../shared/tabs/TabBarMarks.js';

export const AFTER_PINNED_ATTRIBUTE = 'data-vivarcdi-after-pinned';

export class AfterPinned {
  /**
   * Whether the clear row follows Vivaldi's pinned group: the tab strip holds a pinned group with a
   * pinned tab and no Favorites tiles are shown. `today.css` then moves the clear line below the group.
   *
   * @param document The browser window document.
   * @param strip The tab strip.
   * @param group Selector of the pinned group, or null when the catalog lacks it.
   * @param pinned Selector of a pinned tab, or null when the catalog lacks it.
   * @returns Whether the mark applies.
   */
  public static holds(document: Document, strip: HTMLElement, group: string | null, pinned: string | null): boolean {
    if (group === null || pinned === null) {
      return false;
    }
    return strip.querySelector(group)?.querySelector(pinned) != null && document.querySelector(`[${TILES_ATTRIBUTE}]`) === null;
  }
}
