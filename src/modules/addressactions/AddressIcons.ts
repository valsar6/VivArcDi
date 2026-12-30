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

const TRANSLATE_PATHS = [
  'M2 4h7',
  'M5.5 2.5V4',
  'M7.5 4c-.7 2.8-2.6 4.8-5 6',
  'M3.8 6.5c.9 1.6 2.2 2.8 3.7 3.5',
  'M8 14l3-7 3 7',
  'M9.1 11.5h3.8',
];

const INFO_PATHS = ['M8 2.5a5.5 5.5 0 1 0 0 11a5.5 5.5 0 1 0 0-11z', 'M8 7.2v3.8', 'M8 5.2h.01'];

const SEARCH_PATHS = ['M7 2.8a4.2 4.2 0 1 0 0 8.4a4.2 4.2 0 1 0 0-8.4z', 'M10.2 10.2 14 14'];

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

  /** The translate icon, also in the panel and while it reads Show original. */
  public static readonly translate = svg(TRANSLATE_PATHS);

  /** The site information icon: an i in a circle. */
  public static readonly info = svg(INFO_PATHS);

  /** The search icon that starts the open address: a lens. */
  public static readonly search = svg(SEARCH_PATHS);
}
