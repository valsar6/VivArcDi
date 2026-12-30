const HEX_RADIX = 16;
const HEX_DIGITS = 2;
const BYTE = 255;
const HEX3 = /^#([\da-f])([\da-f])([\da-f])$/i;
const HEX6 = /^#[\da-f]{6}$/i;
const RGB = /^rgba?\(\s*(\d+)[,\s]+(\d+)[,\s]+(\d+)\s*(?:[,/]\s*1(?:\.0+)?\s*)?\)$/i;

export class CssColor {
  /**
   * Reads an opaque color as the stylesheet of a window may write it.
   *
   * @param text A color as `#rgb`, `#rrggbb` or `rgb()`.
   * @returns The same color as `#rrggbb`, or null for any other text.
   */
  public static hex(text: string): string | null {
    const color = text.trim();
    if (HEX6.test(color)) {
      return color.toLowerCase();
    }
    const short = HEX3.exec(color);
    if (short !== null) {
      return `#${short.slice(1).map((digit) => digit + digit).join('')}`.toLowerCase();
    }
    const channels = RGB.exec(color)?.slice(1).map(Number);
    return channels === undefined || channels.some((channel) => channel > BYTE)
      ? null
      : `#${channels.map((channel) => channel.toString(HEX_RADIX).padStart(HEX_DIGITS, '0')).join('')}`;
  }
}
