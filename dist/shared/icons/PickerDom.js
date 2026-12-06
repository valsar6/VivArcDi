const PICKER_ATTRIBUTE = "data-vivarcdi-picker";
const HEADER_ATTRIBUTE = "data-vivarcdi-picker-header";
const PANE_ATTRIBUTE = "data-vivarcdi-picker-pane";
const BODY_ATTRIBUTE = "data-vivarcdi-picker-body";
const GRID_ATTRIBUTE = "data-vivarcdi-picker-grid";
const BAR_ATTRIBUTE = "data-vivarcdi-picker-bar";
const TAB_ATTRIBUTE = "data-vivarcdi-picker-tab";
const SEARCH_ATTRIBUTE = "data-vivarcdi-picker-search";
const CELL_ATTRIBUTE = "data-vivarcdi-picker-cell";
const CATEGORY_ATTRIBUTE = "data-vivarcdi-picker-category";
const RESET_ATTRIBUTE = "data-vivarcdi-picker-reset";
const TITLE_ATTRIBUTE = "data-vivarcdi-picker-title";
const REFRESH_ATTRIBUTE = "data-vivarcdi-picker-refresh";
function make(document, tag, attributes = {}) {
  const element = document.createElement(tag);
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  return element;
}
function button(document, label, attributes, onClick) {
  const element = make(document, "button", { type: "button", "aria-label": label, ...attributes });
  element.addEventListener("click", onClick);
  return element;
}
export {
  BAR_ATTRIBUTE,
  BODY_ATTRIBUTE,
  CATEGORY_ATTRIBUTE,
  CELL_ATTRIBUTE,
  GRID_ATTRIBUTE,
  HEADER_ATTRIBUTE,
  PANE_ATTRIBUTE,
  PICKER_ATTRIBUTE,
  REFRESH_ATTRIBUTE,
  RESET_ATTRIBUTE,
  SEARCH_ATTRIBUTE,
  TAB_ATTRIBUTE,
  TITLE_ATTRIBUTE,
  button,
  make
};
