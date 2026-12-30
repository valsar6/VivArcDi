import { VivaldiInk } from "../../modules/sidebarlook/VivaldiInk.js";
import { ColorMath } from "../../modules/spacetheme/ColorMath.js";
import { Palettes } from "../../shared/look/Palettes.js";
import { CssColor } from "./CssColor.js";
const BLACK = "#000000";
const WHITE = "#ffffff";
const LIGHT_PANEL = 0.92;
const DARK_PANEL = 0.12;
const SOFT_INK = 0.75;
const OFF_INK = 0.6;
const LINE_INK = 0.14;
const TINT_INK = 0.08;
const MIN_CONTRAST = 3;
const HIGHLIGHT_STEP = 0.04;
const HIGHLIGHT_STEPS = 25;
const GRADIENT = /^linear-gradient\(/;
const NEUTRAL_COLORS = {
  light: { space: "#ececee", ink: "#212121", gradient: "", highlight: "#2f5fd0" },
  dark: { space: "#1c1c1e", ink: "#f2f2f2", gradient: "", highlight: "#9db8ff" }
};
class PageColors {
  /**
   * Makes the colors of the page from those of its window. Text reaches 4.5:1 on what is behind it, and
   * the marks that carry a meaning reach 3:1.
   *
   * @param colors What the window wears.
   * @returns The style of the page, or null when a color is in a form the page cannot read.
   */
  static of(colors) {
    const [space, groundInk, wanted] = [colors.space, colors.ink, colors.highlight].map((color) => CssColor.hex(color));
    if (!space || !groundInk || !wanted) {
      return null;
    }
    const dark = PageColors.isLight(groundInk);
    const panel = PageColors.#panel(space, dark);
    const ink = VivaldiInk.inkFor(panel, groundInk) ?? groundInk;
    const share = (amount) => ColorMath.mix(panel, ink, amount);
    return {
      dark,
      properties: {
        "--page-ground": GRADIENT.test(colors.gradient) ? colors.gradient : space,
        "--page-ground-ink": groundInk,
        "--page-panel": panel,
        "--page-ink": ink,
        "--page-soft": share(SOFT_INK),
        "--page-off": share(OFF_INK),
        "--page-line": share(LINE_INK),
        "--page-tint": share(TINT_INK),
        "--page-highlight": PageColors.#highlight(wanted, panel, dark)
      }
    };
  }
  /**
   * @param color A color as `#rrggbb`.
   * @returns Whether it reads better on black than on white, as the ink of a dark window does.
   */
  static isLight(color) {
    return Palettes.contrast(color, BLACK) > Palettes.contrast(color, WHITE);
  }
  static #panel(space, dark) {
    if (!dark) {
      return ColorMath.mix(space, WHITE, LIGHT_PANEL);
    }
    const { hue, saturation } = ColorMath.hsl(space);
    return ColorMath.hex({ hue, saturation, lightness: DARK_PANEL });
  }
  static #highlight(wanted, panel, dark) {
    let color = wanted;
    for (let step = 0; step < HIGHLIGHT_STEPS && Palettes.contrast(color, panel) < MIN_CONTRAST; step += 1) {
      color = ColorMath.lighten(color, dark ? HIGHLIGHT_STEP : -HIGHLIGHT_STEP);
    }
    return color;
  }
}
export {
  NEUTRAL_COLORS,
  PageColors
};
