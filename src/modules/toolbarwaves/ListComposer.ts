import { ADDRESS_FIELD_BUTTON, DROPPED_BUTTONS, NAVIGATION_BUTTONS } from './ToolbarButtons.js';
import type { ToolbarLists } from './WaveStrategy.js';

const SPACER = 'FlexibleSpacer';
const FIRST_NAVIGATION = 'Back';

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
   *   lists without the dropped buttons; Back, Forward and Reload that the user lacks go directly before
   *   the address field, after a flexible spacer when the three are new and none is already there.
   */
  public compose(layout: ToolbarLists, current: ToolbarLists): ToolbarLists {
    const missing = NAVIGATION_BUTTONS.filter((id) => ![...current.before, ...current.after].includes(id));
    return {
      before: this.#joined(layout.before, current.before, missing),
      after: this.#joined(layout.after, current.after, missing),
    };
  }

  /**
   * @param lists - A pair of lists.
   * @returns The same pair with only the layout buttons, leaving out a flexible spacer that stands directly before Back.
   */
  public layoutOf(lists: ToolbarLists): ToolbarLists {
    return { before: this.#layoutIn(lists.before), after: this.#layoutIn(lists.after) };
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

  /**
   * @param written - The lists about to be written.
   * @param current - The user's lists now.
   * @returns True when a button that no wave puts in the current lists is not in the lists to write.
   */
  public losesButtons(written: ToolbarLists, current: ToolbarLists): boolean {
    const all = [...current.before, ...current.after];
    const kept = new Set([...written.before, ...written.after]);
    const ofWaves = new Set(all.includes(ADDRESS_FIELD_BUTTON) ? [...this.#layout, ...NAVIGATION_BUTTONS] : this.#layout);
    return all.some((id) => !kept.has(id) && !ofWaves.has(id));
  }

  #joined(layout: readonly string[], user: readonly string[], missing: readonly string[]): string[] {
    const others = user.filter((id) => !this.#layout.has(id) && !DROPPED_BUTTONS.includes(id));
    const at = others.indexOf(ADDRESS_FIELD_BUTTON);
    if (at === -1) {
      return [...layout, ...others];
    }
    const head = [...layout, ...others.slice(0, at)];
    const group = missing.length === NAVIGATION_BUTTONS.length && head.at(-1) !== SPACER ? [SPACER, ...missing] : missing;
    return [...head, ...group, ...others.slice(at)];
  }

  #layoutIn(list: readonly string[]): string[] {
    return list.filter((id, index) => this.#layout.has(id) && !(id === SPACER && list[index + 1] === FIRST_NAVIGATION));
  }
}
