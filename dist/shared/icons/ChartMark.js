const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const SVG_ATTRIBUTES = {
  viewBox: "0 0 48 48",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "1.5",
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
  "aria-hidden": "true",
  focusable: "false"
};
const MARK_ATTRIBUTE = "data-vivarcdi-chart-mark";
const TILT = "rotate(-28 24 22)";
const BUOY = [
  ["path", { d: "M18 30 21 14h6l3 16M19.5 22h9M24 14V9" }],
  ["circle", { cx: "24", cy: "7", r: "2" }],
  ["path", { d: "M8 34c4 0 4-4 8-4s4 4 8 4 4-4 8-4 4 4 8 4" }]
];
const SPYGLASS = [
  ["rect", { x: "5", y: "19", width: "11", height: "6", rx: "1", transform: TILT }],
  ["rect", { x: "16", y: "17.5", width: "12", height: "9", rx: "1", transform: TILT }],
  ["rect", { x: "28", y: "16", width: "14", height: "12", rx: "1", transform: TILT }],
  ["path", { d: "M5 20v4M38 16v12", transform: TILT }],
  ["path", { d: "M10 40c3.5 0 3.5-3 7-3s3.5 3 7 3 3.5-3 7-3 3.5 3 7 3" }]
];
const LIGHTHOUSE = [
  ["path", { d: "M19 40 21 18h6l2 22M20 29h8M20 18v-6h8v6M18 12l6-5 6 5M12 40h24M32 14l8-3M32 17l8 3M16 14l-8-3M16 17l-8 3" }]
];
class ChartMark {
  /**
   * @param document The document the mark is for.
   * @returns A buoy on the water, as an `svg` in the color of the text around it.
   */
  static buoy(document) {
    return ChartMark.#draw(document, "buoy", BUOY);
  }
  /**
   * @param document The document the mark is for.
   * @returns A spyglass over the water, as an `svg` in the color of the text around it.
   */
  static spyglass(document) {
    return ChartMark.#draw(document, "spyglass", SPYGLASS);
  }
  /**
   * @param document The document the mark is for.
   * @returns A lighthouse, as an `svg` in the color of the text around it.
   */
  static lighthouse(document) {
    return ChartMark.#draw(document, "lighthouse", LIGHTHOUSE);
  }
  static #draw(document, name, shapes) {
    const svg = ChartMark.#element(document, "svg", { ...SVG_ATTRIBUTES, [MARK_ATTRIBUTE]: name });
    svg.append(...shapes.map(([tag, attributes]) => ChartMark.#element(document, tag, attributes)));
    return svg;
  }
  static #element(document, tag, attributes) {
    const element = document.createElementNS(SVG_NAMESPACE, tag);
    Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
    return element;
  }
}
export {
  ChartMark
};
