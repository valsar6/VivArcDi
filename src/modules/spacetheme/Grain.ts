const TILE_PX = 128;
const STRONGEST = 0.45;
const DECIMALS = 3;
const FULL = 100;

export class Grain {
  /**
   * A still noise picture that repeats with no seam. Its specks have one color, the one the text is
   * not, so they never make the text harder to read.
   *
   * @param amount From 0 for no picture to 100.
   * @param whiteSpecks Whether the specks are white, for dark text, or black, for light text.
   * @returns The picture as a CSS `url(...)`, or undefined at 0.
   */
  public static image(amount: number, whiteSpecks: boolean): string | undefined {
    if (amount <= 0) {
      return undefined;
    }
    const speck = whiteSpecks ? 1 : 0;
    const strength = ((amount / FULL) * STRONGEST).toFixed(DECIMALS);
    const colors = `0 0 0 0 ${speck} 0 0 0 0 ${speck} 0 0 0 0 ${speck} 0 0 0 ${strength} 0`;
    const svg =
      `<svg xmlns="http://www.w3.org/2000/svg" width="${TILE_PX}" height="${TILE_PX}">` +
      `<filter id="n" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" stitchTiles="stitch"/>` +
      `<feColorMatrix values="${colors}"/></filter><rect width="100%" height="100%" filter="url(#n)"/></svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27')}")`;
  }
}
