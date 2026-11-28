import { ADDRESS_FIELD_BUTTON, NAVIGATION_BUTTONS } from './ToolbarButtons.js';
import type { ToolbarLists } from './WaveStrategy.js';

/** Joins the layout of a wave with the buttons of the user that the wave does not manage. */
export class ListComposer {
  readonly #layout: ReadonlySet<string>;

  /**
   * @param layoutButtons - The ids of the buttons that waves arrange.
   */
  constructor(layoutButtons: ReadonlySet<string>) {
    this.#layout = layoutButtons;
  }

  /**
   * @param layout - The lists of a wave, made of layout buttons.
   * @param current - The user's lists now.
   * @returns For each list, the wave's buttons followed by the other buttons of that list in the user's
   *   lists; Back, Forward and Reload that the user lacks go directly before the address field.
   */
  public compose(layout: ToolbarLists, current: ToolbarLists): ToolbarLists {
    const missing = NAVIGATION_BUTTONS.filter((id) => ![...current.before, ...current.after].includes(id));
    return {
      before: [...layout.before, ...this.#withNavigation(this.#others(current.before), missing)],
      after: [...layout.after, ...this.#withNavigation(this.#others(current.after), missing)],
    };
  }

  /**
   * @param lists - A pair of lists.
   * @returns The same pair with only the layout buttons.
   */
  public layoutOf(lists: ToolbarLists): ToolbarLists {
    return { before: lists.before.filter((id) => this.#layout.has(id)), after: lists.after.filter((id) => this.#layout.has(id)) };
  }

  /**
   * @param written - The lists about to be written.
   * @param current - The user's lists now.
   * @returns True when the user has the address field and the lists to write have none.
   */
  public lacksAddressField(written: ToolbarLists, current: ToolbarLists): boolean {
    const has = (lists: ToolbarLists): boolean => [...lists.before, ...lists.after].includes(ADDRESS_FIELD_BUTTON);
    return has(current) && !has(written);
  }

  #withNavigation(others: string[], missing: readonly string[]): string[] {
    const at = others.indexOf(ADDRESS_FIELD_BUTTON);
    return at === -1 ? others : [...others.slice(0, at), ...missing, ...others.slice(at)];
  }

  #others(list: readonly string[]): string[] {
    return list.filter((id) => !this.#layout.has(id));
  }
}
