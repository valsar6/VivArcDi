import { Palettes } from "../../shared/look/Palettes.js";
import { FULL } from "../../shared/look/SpaceColor.js";
import { ColorField } from "./ColorField.js";
import { ColorMath } from "./ColorMath.js";
import { Grain } from "./Grain.js";
const MIN_CONTRAST = 4.5;
const LIGHT_LIGHTNESS = 0.82;
const DARK_LIGHTNESS = 0.24;
const PALETTE_NAME = "space";
const LIGHT_SURFACE = "#f2f2f2";
const DARK_SURFACE = "#1c1c1c";
const DARK_INK = "#212121";
const LIGHT_INK = "#f2f2f2";
const LIGHT_PILL = "#ffffff";
const PILL_TINT = 0.14;
const DOWN = 180;
const BETWEEN = 10;
const LIGHTNESS_STEP = 0.04;
class SpacePalette {
  /**
   * The colors of a workspace: always a gradient, since the frame around the page shows only that,
   * with a text color that can be read on every part of it.
   *
   * @param color The chosen color.
   * @param dark Whether the theme in use is dark, for a color that follows it.
   * @returns The palette to paint.
   */
  static from(color, dark) {
    const preset = Palettes.all.find(({ name }) => name === color.preset);
    return SpacePalette.#grained(preset === void 0 ? SpacePalette.#computed(color, dark) : SpacePalette.#kept(preset), color.grain);
  }
  /**
   * @param color The chosen color.
   * @param dark Whether the theme in use is dark.
   * @returns Whether the color shows its dark variant.
   */
  static isDark({ scheme }, dark) {
    return scheme === "auto" ? dark : scheme === "dark";
  }
  /**
   * @param stops The colors of a gradient, as `#rrggbb`.
   * @returns The stops and nine colors between each two, since the middle can be darker than both ends.
   */
  static samples(stops) {
    return stops.flatMap((stop, index) => {
      const next = stops[index + 1];
      return next === void 0 ? [stop] : Array.from({ length: BETWEEN }, (_, step) => ColorMath.mix(stop, next, step / BETWEEN));
    });
  }
  /**
   * @param ink The text color.
   * @param colors The colors behind the text.
   * @returns The lowest contrast of the text on them.
   */
  static worstContrast(ink, colors) {
    return Math.min(...colors.map((color) => Palettes.contrast(ink, color)));
  }
  static #kept(preset) {
    return { ...preset, gradient: preset.gradient ?? { angle: DOWN, stops: [preset.space, preset.space] } };
  }
  static #computed(color, themeIsDark) {
    const dark = SpacePalette.isDark(color, themeIsDark);
    const picked = color.handles.map(
      (handle) => ColorMath.mix(dark ? DARK_SURFACE : LIGHT_SURFACE, ColorField.colorAt(handle, dark ? DARK_LIGHTNESS : LIGHT_LIGHTNESS), color.intensity / FULL)
    );
    const ink = SpacePalette.#inkFor(picked);
    const stops = SpacePalette.#readable(picked, ink);
    const space = stops[stops.length - 1 >> 1] ?? LIGHT_SURFACE;
    const [pill = LIGHT_PILL] = ink === DARK_INK ? [LIGHT_PILL] : SpacePalette.#readable([ColorMath.mix(space, ink, PILL_TINT)], ink);
    return { name: PALETTE_NAME, space, pill, ink, gradient: { angle: DOWN, stops: stops.length === 1 ? [space, space] : stops } };
  }
  static #inkFor(stops) {
    const colors = SpacePalette.samples(stops);
    return SpacePalette.worstContrast(DARK_INK, colors) >= SpacePalette.worstContrast(LIGHT_INK, colors) ? DARK_INK : LIGHT_INK;
  }
  static #readable(stops, ink) {
    const away = ink === DARK_INK ? LIGHTNESS_STEP : -LIGHTNESS_STEP;
    let moved = [...stops];
    while (SpacePalette.worstContrast(ink, SpacePalette.samples(moved)) < MIN_CONTRAST) {
      moved = moved.map((stop) => ColorMath.lighten(stop, away));
    }
    return moved;
  }
  static #grained(palette, amount) {
    const grain = Grain.image(amount, Palettes.contrast(palette.ink, LIGHT_PILL) >= MIN_CONTRAST);
    return grain === void 0 ? palette : { ...palette, grain };
  }
}
export {
  DARK_LIGHTNESS,
  LIGHT_LIGHTNESS,
  MIN_CONTRAST,
  SpacePalette
};
