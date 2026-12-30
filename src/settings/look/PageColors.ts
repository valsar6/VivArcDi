import type { WindowColors } from '../../modules/settingspage/bridge/WindowColorsProtocol.js';
import { VivaldiInk } from '../../modules/sidebarlook/VivaldiInk.js';
import { ColorMath } from '../../modules/spacetheme/ColorMath.js';
import { Palettes } from '../../shared/look/Palettes.js';
import { CssColor } from './CssColor.js';

const BLACK = '#000000';
const WHITE = '#ffffff';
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

/** The custom properties of the page, by name. */
export type PageProperties = Readonly<Record<`--page-${string}`, string>>;

/** The colors of the settings page. */
export interface PageStyle {
  /** Whether the page is dark, for the parts the browser draws. */
  readonly dark: boolean;
  readonly properties: PageProperties;
}

/** The colors of a page whose window does not answer. */
export const NEUTRAL_COLORS: Readonly<Record<'light' | 'dark', WindowColors>> = {
  light: { space: '#ececee', ink: '#212121', gradient: '', highlight: '#2f5fd0' },
  dark: { space: '#1c1c1e', ink: '#f2f2f2', gradient: '', highlight: '#9db8ff' },
};

export class PageColors {
  /**
   * Makes the colors of the page from those of its window. Text reaches 4.5:1 on what is behind it, and
   * the marks that carry a meaning reach 3:1.
   *
   * @param colors What the window wears.
   * @returns The style of the page, or null when a color is in a form the page cannot read.
   */
  public static of(colors: WindowColors): PageStyle | null {
    const [space, groundInk, wanted] = [colors.space, colors.ink, colors.highlight].map((color) => CssColor.hex(color));
    if (!space || !groundInk || !wanted) {
      return null;
    }
    const dark = PageColors.isLight(groundInk);
    const panel = PageColors.#panel(space, dark);
    const ink = VivaldiInk.inkFor(panel, groundInk) ?? groundInk;
    const share = (amount: number): string => ColorMath.mix(panel, ink, amount);
    return {
      dark,
      properties: {
        '--page-ground': GRADIENT.test(colors.gradient) ? colors.gradient : space,
        '--page-ground-ink': groundInk,
        '--page-panel': panel,
        '--page-ink': ink,
        '--page-soft': share(SOFT_INK),
        '--page-off': share(OFF_INK),
        '--page-line': share(LINE_INK),
        '--page-tint': share(TINT_INK),
        '--page-highlight': PageColors.#highlight(wanted, panel, dark),
      },
    };
  }

  /**
   * @param color A color as `#rrggbb`.
   * @returns Whether it reads better on black than on white, as the ink of a dark window does.
   */
  public static isLight(color: string): boolean {
    return Palettes.contrast(color, BLACK) > Palettes.contrast(color, WHITE);
  }

  static #panel(space: string, dark: boolean): string {
    if (!dark) {
      return ColorMath.mix(space, WHITE, LIGHT_PANEL);
    }
    const { hue, saturation } = ColorMath.hsl(space);
    return ColorMath.hex({ hue, saturation, lightness: DARK_PANEL });
  }

  static #highlight(wanted: string, panel: string, dark: boolean): string {
    let color = wanted;
    for (let step = 0; step < HIGHLIGHT_STEPS && Palettes.contrast(color, panel) < MIN_CONTRAST; step += 1) {
      color = ColorMath.lighten(color, dark ? HIGHLIGHT_STEP : -HIGHLIGHT_STEP);
    }
    return color;
  }
}
