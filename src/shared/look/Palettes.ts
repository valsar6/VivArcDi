export interface Gradient {
  /** Direction in degrees, as in CSS `linear-gradient`. */
  angle: number;
  /** Colors from the start to the end of the gradient. */
  stops: readonly string[];
}

export interface Palette {
  /** Name used in `config.json`. */
  name: string;
  /** Color of the space: the background of the tab bar. */
  space: string;
  /** Gradient painted behind the tab bar and around the page; the space color is the fallback without it. */
  gradient?: Gradient;
  /** A still noise picture over the color, as a CSS image; nothing is drawn without it. */
  grain?: string;
  /** Color of the active pill. */
  pill: string;
  /** Color of the text. */
  ink: string;
}

const HEX_RADIX = 16;
const BYTE = 255;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
const RED_WEIGHT = 0.2126;
const GREEN_WEIGHT = 0.7152;
const BLUE_WEIGHT = 0.0722;
const LINEAR_THRESHOLD = 0.04045;
const LINEAR_SLOPE = 12.92;
const GAMMA_OFFSET = 0.055;
const GAMMA_SCALE = 1.055;
const GAMMA = 2.4;
const CONTRAST_OFFSET = 0.05;

const VIVALDI_PALETTE: Palette = Object.freeze({
  name: 'vivaldi',
  space: 'var(--colorBg, #d0c9c5)',
  pill: 'var(--colorBgIntense, #ffffff)',
  ink: 'var(--colorFg, #212121)',
});

export class Palettes {
  /**
   * `arclight`, the coral-to-aqua gradient of Arc's light theme, the pink, green and dark themes
   * (`arcpink`, `arcgreen`, `arcdark`, `arcdarkpure`), then the six palettes close to Arc's light blue.
   */
  public static readonly all: readonly Palette[] = Object.freeze([
    {
      name: 'arclight',
      space: '#d0c9c5',
      gradient: { angle: 135, stops: ['#f3b8ac', '#d0c9c5', '#8ae3f2'] },
      pill: '#ffffff',
      ink: '#212121',
    },
    {
      name: 'arcpink',
      space: '#ead0dd',
      gradient: { angle: 180, stops: ['#d8b5dd', '#ead0dd', '#f7e4d6'] },
      pill: '#ffffff',
      ink: '#212121',
    },
    {
      name: 'arcgreen',
      space: '#b6d2d3',
      gradient: { angle: 180, stops: ['#a0c1c8', '#b6d2d3', '#d1ddd1'] },
      pill: '#ffffff',
      ink: '#212121',
    },
    {
      name: 'arcdark',
      space: '#501d3c',
      gradient: { angle: 180, stops: ['#2e1141', '#501d3c', '#5f243a'] },
      pill: '#672877',
      ink: '#f2f2f2',
    },
    { name: 'arcdarkpure', space: '#151515', pill: '#323232', ink: '#f2f2f2' },
    { name: 'sky', space: '#a3cee0', pill: '#e9f3f7', ink: '#0f2129' },
    { name: 'ice', space: '#b8dbe8', pill: '#eef6f9', ink: '#0f2129' },
    { name: 'powder', space: '#9fc2dd', pill: '#e7eff6', ink: '#0f1f2c' },
    { name: 'aqua', space: '#9fd6d2', pill: '#e8f5f4', ink: '#0e2423' },
    { name: 'mist', space: '#b3c7d6', pill: '#edf2f6', ink: '#141f28' },
    { name: 'lagoon', space: '#8ec5cf', pill: '#e4f1f4', ink: '#0c2126' },
  ]);

  /**
   * Name of the skin whose colors are those of the active Vivaldi theme; kept apart from `all`,
   * whose palettes are fixed hex colors.
   */
  public static readonly vivaldiName = 'vivaldi';

  /**
   * The names of the palettes, in the order of `all`, then the `vivaldi` skin.
   */
  public static readonly names: readonly string[] = Object.freeze([...Palettes.all.map((palette) => palette.name), Palettes.vivaldiName]);

  /**
   * Name of the palette a workspace without a color of its own uses.
   */
  public static readonly defaultName = 'arclight';

  /**
   * @param name A palette name from `config.json`.
   * @returns The palette, or the default one when the name is unknown.
   */
  public static byName(name: unknown): Palette {
    if (name === Palettes.vivaldiName) {
      return VIVALDI_PALETTE;
    }
    return Palettes.all.find((palette) => palette.name === name) ?? Palettes.#named(Palettes.defaultName);
  }

  /**
   * @param gradient A palette gradient.
   * @returns The CSS `linear-gradient(...)` value for it.
   */
  public static css(gradient: Gradient): string {
    return `linear-gradient(${gradient.angle}deg, ${gradient.stops.join(', ')})`;
  }

  /**
   * Computes the WCAG contrast ratio of two colors.
   *
   * @param first A color as `#rrggbb`.
   * @param second A color as `#rrggbb`.
   * @returns The ratio, from 1 (same color) to 21 (black on white).
   */
  public static contrast(first: string, second: string): number {
    const [light, dark] = [Palettes.#luminance(first), Palettes.#luminance(second)].sort((a, b) => b - a) as [number, number];
    return (light + CONTRAST_OFFSET) / (dark + CONTRAST_OFFSET);
  }

  static #named(name: string): Palette {
    return Palettes.all.find((palette) => palette.name === name) as Palette;
  }

  static #luminance(color: string): number {
    const rgb = Number.parseInt(color.slice(1), HEX_RADIX);
    const [red, green, blue] = [rgb >> RED_SHIFT, rgb >> GREEN_SHIFT, rgb].map((shifted) => Palettes.#linear((shifted & BYTE) / BYTE)) as [number, number, number];
    return RED_WEIGHT * red + GREEN_WEIGHT * green + BLUE_WEIGHT * blue;
  }

  static #linear(channel: number): number {
    return channel <= LINEAR_THRESHOLD ? channel / LINEAR_SLOPE : ((channel + GAMMA_OFFSET) / GAMMA_SCALE) ** GAMMA;
  }
}
