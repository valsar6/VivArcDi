const ROW_ATTRIBUTE = "data-vivarcdi-preview-row";
const PAGE_ATTRIBUTE = "data-vivarcdi-preview-page";
const ITEM_ATTRIBUTE = "data-vivarcdi-preview-item";
class PreviewDrawing {
  /**
   * @param host Element that receives the drawing.
   * @param shape The measured structure of the wave.
   */
  draw(host, shape) {
    const document = host.ownerDocument;
    const page = document.createElement("div");
    page.setAttribute(PAGE_ATTRIBUTE, "");
    host.replaceChildren(...shape.before.map((row) => this.#row(document, row)), page, ...shape.after.map((row) => this.#row(document, row)));
  }
  #row(document, row) {
    const element = document.createElement("div");
    element.setAttribute(ROW_ATTRIBUTE, row.kind);
    element.setAttribute("data-width", row.width);
    if (row.kind !== "spacer") {
      for (let index = 0; index < row.items; index += 1) {
        const item = document.createElement("span");
        item.setAttribute(ITEM_ATTRIBUTE, "");
        element.append(item);
      }
    }
    return element;
  }
}
export {
  ITEM_ATTRIBUTE,
  PAGE_ATTRIBUTE,
  PreviewDrawing,
  ROW_ATTRIBUTE
};
