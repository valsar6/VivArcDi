import { Palettes } from '../../shared/look/Palettes.js';

const HEX_RADIX = 16;
const BYTE = 255;
const MIN_CONTRAST = 4.5;
/** The share of the ink in the secondary text, the token `$sidebar-muted-ink`. */
export const MUTED_SHARE = 0.75;
const SPACE_VARIABLE = '--colorBg';
const INK_VARIABLE = '--colorFg';
const HEX3 = /^#([\da-f])([\da-f])([\da-f])$/i;
const HEX6 = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i;
const RGB = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)/i;
const INKS: ReadonlyArray<readonly [string, Rgb]> = [
  ['#000000', [0, 0, 0]],
  ['#ffffff', [BYTE, BYTE, BYTE]],
];

type Rgb = readonly [number, number, number];

function hexChannels(match: RegExpExecArray, doubled: boolean): Rgb {
  const [, red = '', green = '', blue = ''] = match;
  const channel = (part: string): number => Number.parseInt(doubled ? part + part : part, HEX_RADIX);
  return [channel(red), channel(green), channel(blue)];
}

function rgbChannels(match: RegExpExecArray): Rgb {
  const [, red = '', green = '', blue = ''] = match;
  return [Number(red), Number(green), Number(blue)];
}

function parse(color: string): Rgb | null {
  const text = color.trim();
  const short = HEX3.exec(text);
  if (short !== null) {
    return hexChannels(short, true);
  }
  const long = HEX6.exec(text);
  if (long !== null) {
    return hexChannels(long, false);
  }
  const rgb = RGB.exec(text);
  return rgb === null ? null : rgbChannels(rgb);
}

function format([red, green, blue]: Rgb): string {
  return `#${[red, green, blue].map((channel) => Math.round(channel).toString(HEX_RADIX).padStart(2, '0')).join('')}`;
}

function over([inkRed = 0, inkGreen = 0, inkBlue = 0]: Rgb, [spaceRed = 0, spaceGreen = 0, spaceBlue = 0]: Rgb): Rgb {
  return [
    inkRed * MUTED_SHARE + spaceRed * (1 - MUTED_SHARE),
    inkGreen * MUTED_SHARE + spaceGreen * (1 - MUTED_SHARE),
    inkBlue * MUTED_SHARE + spaceBlue * (1 - MUTED_SHARE),
  ];
}

/**
 * Keeps the secondary text of the `vivaldi` skin readable: when the ink of the theme mixed with the
 * space color would fall under 4.5:1, black or white takes its place.
 */
export class VivaldiInk {
  /**
   * @param space The color of the space read from the active Vivaldi theme.
   * @param ink The color of the text read from the active Vivaldi theme.
   * @returns The ink to use instead of the theme's, or null when the theme's own ink is readable.
   */
  public static inkFor(space: string, ink: string): string | null {
    const background = parse(space);
    const text = parse(ink);
    if (background === null) {
      return null;
    }
    if (text !== null && VivaldiInk.#ratio(over(text, background), background) >= MIN_CONTRAST) {
      return null;
    }
    const [best] = INKS.map(([hex, rgb]) => ({ hex, ratio: VivaldiInk.#ratio(over(rgb, background), background) })).sort((first, second) => second.ratio - first.ratio);
    return best?.hex ?? null;
  }

  /**
   * @param document The browser window document.
   * @param browser Vivaldi's root element, where the theme variables are set.
   * @returns The ink to use instead of the theme's, or null when the theme's own ink is readable.
   */
  public static override(document: Document, browser: Element): string | null {
    const style = document.defaultView?.getComputedStyle(browser);
    if (style === undefined || style === null) {
      return null;
    }
    return VivaldiInk.inkFor(style.getPropertyValue(SPACE_VARIABLE), style.getPropertyValue(INK_VARIABLE));
  }

  static #ratio(secondary: Rgb, space: Rgb): number {
    return Palettes.contrast(format(secondary), format(space));
  }
}
