const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
const SVG_ATTRIBUTES = {
  viewBox: "0 0 16 16",
  fill: "none",
  stroke: "currentColor",
  "stroke-width": "1.3",
  "stroke-linecap": "round",
  "stroke-linejoin": "round",
  "aria-hidden": "true",
  focusable: "false"
};
const ARCHIVE_SHAPES = [
  ["rect", { x: "1.75", y: "6", width: "12.5", height: "2.25", rx: "0.75" }],
  ["path", { d: "M2.75 8.25V12.5a1.75 1.75 0 0 0 1.75 1.75h7a1.75 1.75 0 0 0 1.75-1.75V8.25" }],
  ["path", { d: "M6.25 10.75h3.5" }],
  ["path", { d: "M12.25 1Q12.25 2.75 14 2.75Q12.25 2.75 12.25 4.5Q12.25 2.75 10.5 2.75Q12.25 2.75 12.25 1z" }]
];
class ArchiveIcon {
  /**
   * Draws the archive icon: an inline stroke `svg` in the color of the text around it. It has no width
   * or height, the stylesheet sizes it.
   *
   * @param document The browser window document.
   * @returns The `svg` element.
   */
  static create(document) {
    const svg = document.createElementNS(SVG_NAMESPACE, "svg");
    Object.entries(SVG_ATTRIBUTES).forEach(([name, value]) => svg.setAttribute(name, value));
    for (const [tag, attributes] of ARCHIVE_SHAPES) {
      const shape = document.createElementNS(SVG_NAMESPACE, tag);
      Object.entries(attributes).forEach(([name, value]) => shape.setAttribute(name, value));
      svg.append(shape);
    }
    return svg;
  }
}
export {
  ARCHIVE_SHAPES,
  ArchiveIcon
};
