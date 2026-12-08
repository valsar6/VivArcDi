const SVG_NAMESPACE = 'http://www.w3.org/2000/svg';
const SVG_ATTRIBUTES: Readonly<Record<string, string>> = {
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  'stroke-width': '1.3',
  'stroke-linecap': 'round',
  'stroke-linejoin': 'round',
  'aria-hidden': 'true',
  focusable: 'false',
};

const BOOK_SHAPES: ReadonlyArray<readonly [string, Record<string, string>]> = [
  ['rect', { x: '2', y: '2.75', width: '3.25', height: '10.5', rx: '0.75' }],
  ['rect', { x: '6.5', y: '2.75', width: '3.25', height: '10.5', rx: '0.75' }],
  ['path', { d: 'M11.5 3.25l2.25.5a1.5 1.5 0 0 1 1.1 1.8l-1.9 8a1.5 1.5 0 0 1-1.8 1.1l-2.25-.5' }],
];

export class LibraryIcon {
  /**
   * Draws the books icon: an inline stroke `svg` in the color of the text around it, 16 by 16 and
   * `aria-hidden`. It has no width or height, the stylesheet sizes it.
   *
   * @param document The browser window document.
   * @returns The `svg` element.
   */
  public static create(document: Document): SVGElement {
    const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
    Object.entries(SVG_ATTRIBUTES).forEach(([name, value]) => svg.setAttribute(name, value));
    for (const [tag, attributes] of BOOK_SHAPES) {
      const shape = document.createElementNS(SVG_NAMESPACE, tag);
      Object.entries(attributes).forEach(([name, value]) => shape.setAttribute(name, value));
      svg.append(shape);
    }
    return svg;
  }
}
