const SIZE = 16;
const STROKE_WIDTH = 1.5;

const LINK_PATHS = ['M6.5 9.5l3-3', 'M7 4.5l.8-.8a2.5 2.5 0 0 1 3.5 3.5l-1.5 1.5', 'M9 11.5l-.8.8a2.5 2.5 0 0 1-3.5-3.5l1.5-1.5'];

const SLIDERS_PATHS = [
  'M2 5h6.5',
  'M12.5 5H14',
  'M10.5 3.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3z',
  'M2 11h1.5',
  'M7.5 11H14',
  'M5.5 9.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 1 0 0-3z',
];

const svg = (paths: readonly string[]): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}" fill="none" ` +
  `stroke="currentColor" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
  `${paths.map((path) => `<path d="${path}"/>`).join('')}</svg>`;

/** The drawings of the address buttons, in the color of the text around them. */
export class AddressIcons {
  /** The copy link icon: two chain links. */
  public static readonly copyLink = svg(LINK_PATHS);

  /** The site controls icon: two sliders. */
  public static readonly siteControls = svg(SLIDERS_PATHS);
}
