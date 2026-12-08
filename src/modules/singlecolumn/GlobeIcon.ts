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

const GLOBE_SHAPES: ReadonlyArray<readonly [string, Record<string, string>]> = [
  ['circle', { cx: '8', cy: '8', r: '5.75' }],
  ['path', { d: 'M2.25 8h11.5' }],
  ['path', { d: 'M8 2.25c1.75 1.75 2.5 3.75 2.5 5.75s-.75 4-2.5 5.75c-1.75-1.75-2.5-3.75-2.5-5.75S6.25 4 8 2.25z' }],
];

export class GlobeIcon {
  /**
   * Draws the globe of a web panel that has no icon of its own.
   *
   * @param document The browser window document.
   * @returns The `svg` element.
   */
  public static create(document: Document): SVGElement {
    const svg = document.createElementNS(SVG_NAMESPACE, 'svg');
    Object.entries(SVG_ATTRIBUTES).forEach(([name, value]) => svg.setAttribute(name, value));
    for (const [tag, attributes] of GLOBE_SHAPES) {
      const shape = document.createElementNS(SVG_NAMESPACE, tag);
      Object.entries(attributes).forEach(([name, value]) => shape.setAttribute(name, value));
      svg.append(shape);
    }
    return svg;
  }
}
