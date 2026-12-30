import { ITEM_ATTRIBUTE, ROW_ATTRIBUTE } from "../../modules/settingspage/bridge/PreviewDrawing.js";
import { Palettes } from "../../shared/look/Palettes.js";
const WINDOW_ATTRIBUTE = "data-vivarcdi-window";
const BAR_ATTRIBUTE = "data-vivarcdi-window-bar";
const FAVORITES_ATTRIBUTE = "data-vivarcdi-window-favorites";
const TABS_ATTRIBUTE = "data-vivarcdi-window-tabs";
const PAGE_ATTRIBUTE = "data-vivarcdi-window-page";
const FAVORITES = 4;
const TABS = 4;
const LINES = 5;
class WindowDrawing {
  /**
   * Replaces what the element holds with the drawing, which assistive technology skips.
   *
   * @param host Element that receives the drawing.
   * @param picture What to draw.
   */
  static draw(host, { colors, rows, page }) {
    const make = (mark, value = "", children = []) => {
      const element = host.ownerDocument.createElement("div");
      element.setAttribute(mark, value);
      element.append(...children);
      return element;
    };
    const blanks = (count) => Array.from({ length: count }, () => host.ownerDocument.createElement("span"));
    const buttons = ({ kind, width, items }) => {
      const row = make(ROW_ATTRIBUTE, kind, kind === "spacer" ? [] : blanks(items));
      Array.from(row.children).forEach((item) => item.setAttribute(ITEM_ATTRIBUTE, ""));
      row.setAttribute("data-width", width);
      return row;
    };
    const bar = make(BAR_ATTRIBUTE, "", [
      ...rows.before.map(buttons),
      make(FAVORITES_ATTRIBUTE, "", blanks(FAVORITES)),
      make(TABS_ATTRIBUTE, "", blanks(TABS)),
      ...rows.after.map(buttons)
    ]);
    const drawing = make(WINDOW_ATTRIBUTE, "", [bar, make(PAGE_ATTRIBUTE, page ?? "", blanks(LINES))]);
    drawing.setAttribute("aria-hidden", "true");
    if (colors !== void 0) {
      drawing.style.setProperty("--window-ground", colors.gradient === void 0 ? colors.space : Palettes.css(colors.gradient));
      drawing.style.setProperty("--window-pill", colors.pill);
      drawing.style.setProperty("--window-ink", colors.ink);
    }
    host.replaceChildren(drawing);
  }
}
export {
  BAR_ATTRIBUTE,
  FAVORITES_ATTRIBUTE,
  PAGE_ATTRIBUTE,
  TABS_ATTRIBUTE,
  WINDOW_ATTRIBUTE,
  WindowDrawing
};
