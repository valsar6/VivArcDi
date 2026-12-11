import { Module } from "../../core/boot/Module.js";
import { ColumnMark } from "./ColumnMark.js";
import { FixedEnds } from "./FixedEnds.js";
import { StripOverflow } from "./StripOverflow.js";
class ColumnScroll extends Module {
  static id = "column-scroll";
  #mark = null;
  #ends = null;
  #overflow = null;
  /**
   * Makes the sidebar below the Favorites scroll as one list, as in Arc: marks the column of the
   * vertical tab bar so that `column-scroll.css` takes the scroll away from the folder section and
   * from Vivaldi's tab strip and gives it to the column. IF the selectors of the column are not in
   * the catalog, THEN the column stays as Vivaldi draws it and a warning is logged. The toolbars above
   * and below the tab list stay fixed at the two ends of the column; IF their selectors are not in the
   * catalog, THEN they scroll with the list and a warning is logged.
   *
   * @param context What the module may use.
   */
  start({ document, selectors, logger }) {
    if (!selectors.has("tabsContainer") || !selectors.has("verticalTabBar") || !selectors.has("tabStrip")) {
      logger.warn("the column selectors are missing: the single scroll is off");
      return;
    }
    const mark = new ColumnMark(document, { column: selectors.get("tabsContainer"), verticalBar: selectors.get("verticalTabBar") });
    const ends = this.#fixedEnds(document, selectors, logger);
    if (ends !== null) {
      mark.follow((column) => ends.sync(column));
    }
    mark.start();
    this.#mark = mark;
    this.#ends = ends;
    this.#overflow = new StripOverflow(document, { column: selectors.get("tabsContainer"), strip: selectors.get("tabStrip") });
    this.#overflow.start();
  }
  /**
   * Removes the mark and stops following Vivaldi's redraws.
   */
  stop() {
    this.#ends?.stop();
    this.#ends = null;
    this.#overflow?.stop();
    this.#overflow = null;
    this.#mark?.stop();
    this.#mark = null;
  }
  #fixedEnds(document, selectors, logger) {
    if (!selectors.has("toolbarBefore") || !selectors.has("toolbarAfter")) {
      logger.warn("the toolbar selectors are missing: the top and bottom of the sidebar scroll with the list");
      return null;
    }
    return new FixedEnds(document, { top: selectors.get("toolbarBefore"), bottom: selectors.get("toolbarAfter") });
  }
}
export {
  ColumnScroll
};
