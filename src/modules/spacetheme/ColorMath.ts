export interface Hsl {
  /** From 0 to 360. */
  hue: number;
  /** From 0 to 1. */
  saturation: number;
  /** From 0 to 1. */
  lightness: number;
}

type Rgb = readonly [number, number, number];

const HEX_RADIX = 16;
const HEX_DIGITS = 2;
const BYTE = 255;
const RED_SHIFT = 16;
const GREEN_SHIFT = 8;
const TURN = 360;
const SECTOR = 60;
const SECTORS = 6;
const HALF = 0.5;
const GREEN_SECTOR = 2;
const BLUE_SECTOR = 4;
const RED_OFFSET = 0;
const GREEN_OFFSET = 8;
const BLUE_OFFSET = 4;
const HUE_STEPS = 12;
const HUE_STEP = 30;
const RISE = 3;
const FALL = 9;

const clamped = (value: number): number => Math.min(1, Math.max(0, value));

const rgbOf = (color: string): Rgb => {
  const value = Number.parseInt(color.slice(1), HEX_RADIX);
  return [((value >> RED_SHIFT) & BYTE) / BYTE, ((value >> GREEN_SHIFT) & BYTE) / BYTE, (value & BYTE) / BYTE];
};

const hexOf = (rgb: Rgb): string =>
  `#${rgb.map((channel) => Math.round(clamped(channel) * BYTE).toString(HEX_RADIX).padStart(HEX_DIGITS, '0')).join('')}`;

const sectorOf = ([red, green, blue]: Rgb, top: number, spread: number): number => {
  if (top === red) {
    return ((green - blue) / spread + SECTORS) % SECTORS;
  }
  return top === green ? (blue - red) / spread + GREEN_SECTOR : (red - green) / spread + BLUE_SECTOR;
};

export class ColorMath {
  /**
   * @param color A color as `#rrggbb`.
   * @returns Its hue, saturation and lightness; a grey has hue 0.
   */
  public static hsl(color: string): Hsl {
    const rgb = rgbOf(color);
    const top = Math.max(...rgb);
    const bottom = Math.min(...rgb);
    const spread = top - bottom;
    const lightness = (top + bottom) / 2;
    if (spread === 0) {
      return { hue: 0, saturation: 0, lightness };
    }
    return { hue: sectorOf(rgb, top, spread) * SECTOR, saturation: spread / (1 - Math.abs(2 * lightness - 1)), lightness };
  }

  /**
   * @param color Hue, saturation and lightness.
   * @returns The color as `#rrggbb`.
   */
  public static hex({ hue, saturation, lightness }: Hsl): string {
    const reach = clamped(saturation) * Math.min(clamped(lightness), 1 - clamped(lightness));
    const channel = (offset: number): number => {
      const step = (offset + (hue % TURN) / HUE_STEP) % HUE_STEPS;
      return clamped(lightness) - reach * Math.max(-1, Math.min(step - RISE, FALL - step, 1));
    };
    return hexOf([channel(RED_OFFSET), channel(GREEN_OFFSET), channel(BLUE_OFFSET)]);
  }

  /**
   * @param from The color at 0, as `#rrggbb`.
   * @param to The color at 1, as `#rrggbb`.
   * @param share How much of `to` the result has, from 0 to 1.
   * @returns The mix, computed on the sRGB values as a CSS gradient does.
   */
  public static mix(from: string, to: string, share: number = HALF): string {
    const [start, end] = [rgbOf(from), rgbOf(to)];
    const channel = (index: 0 | 1 | 2): number => start[index] + (end[index] - start[index]) * share;
    return hexOf([channel(0), channel(1), channel(2)]);
  }

  /**
   * @param color A color as `#rrggbb`.
   * @param points How much lightness to add, from -1 to 1.
   * @returns The same hue and saturation, lighter or darker.
   */
  public static lighten(color: string, points: number): string {
    const { hue, saturation, lightness } = ColorMath.hsl(color);
    return ColorMath.hex({ hue, saturation, lightness: lightness + points });
  }
}
