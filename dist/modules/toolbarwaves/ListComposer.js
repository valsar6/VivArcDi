import { ADDRESS_FIELD_BUTTON, DROPPED_BUTTONS, NAVIGATION_BUTTONS } from "./ToolbarButtons.js";
const SPACER = "FlexibleSpacer";
const FIRST_NAVIGATION = "Back";
class ListComposer {
  #layout;
  /**
   * @param layoutButtons - The ids of the buttons that waves arrange.
   */
  constructor(layoutButtons) {
    this.#layout = layoutButtons;
  }
  /**
   * @param layout - The lists of a wave, made of layout buttons.
   * @param current - The user's lists now.
   * @returns For each list, the wave's buttons followed by the other buttons of that list in the user's
   *   lists without the dropped buttons; Back, Forward and Reload that the user lacks go directly before
   *   the address field, after a flexible spacer when the three are new and none is already there.
   */
  compose(layout, current) {
    const missing = NAVIGATION_BUTTONS.filter((id) => ![...current.before, ...current.after].includes(id));
    return {
      before: this.#joined(layout.before, current.before, missing),
      after: this.#joined(layout.after, current.after, missing)
    };
  }
  /**
   * @param lists - A pair of lists.
   * @returns The same pair with only the layout buttons, leaving out a flexible spacer that stands directly before Back.
   */
  layoutOf(lists) {
    return { before: this.#layoutIn(lists.before), after: this.#layoutIn(lists.after) };
  }
  /**
   * @param written - The lists about to be written.
   * @param current - The user's lists now.
   * @returns True when the user has the address field and the lists to write have none.
   */
  lacksAddressField(written, current) {
    const has = (lists) => [...lists.before, ...lists.after].includes(ADDRESS_FIELD_BUTTON);
    return has(current) && !has(written);
  }
  /**
   * @param written - The lists about to be written.
   * @param current - The user's lists now.
   * @returns True when a button that no wave puts in the current lists is not in the lists to write.
   */
  losesButtons(written, current) {
    const all = [...current.before, ...current.after];
    const kept = /* @__PURE__ */ new Set([...written.before, ...written.after]);
    const ofWaves = new Set(all.includes(ADDRESS_FIELD_BUTTON) ? [...this.#layout, ...NAVIGATION_BUTTONS] : this.#layout);
    return all.some((id) => !kept.has(id) && !ofWaves.has(id));
  }
  #joined(layout, user, missing) {
    const others = user.filter((id) => !this.#layout.has(id) && !DROPPED_BUTTONS.includes(id));
    const at = others.indexOf(ADDRESS_FIELD_BUTTON);
    if (at === -1) {
      return [...layout, ...others];
    }
    const head = [...layout, ...others.slice(0, at)];
    const group = missing.length === NAVIGATION_BUTTONS.length && head.at(-1) !== SPACER ? [SPACER, ...missing] : missing;
    return [...head, ...group, ...others.slice(at)];
  }
  #layoutIn(list) {
    return list.filter((id, index) => this.#layout.has(id) && !(id === SPACER && list[index + 1] === FIRST_NAVIGATION));
  }
}
export {
  ListComposer
};
