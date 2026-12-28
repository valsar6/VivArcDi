import { Palettes } from "../../shared/look/Palettes.js";
import { ColorField } from "./ColorField.js";
import { LIGHT_LIGHTNESS } from "./SpacePalette.js";
const ARC_COLORS = [
  ["White", "#ffffff"],
  ["Pink", "#ff0080"],
  ["Purple", "#aa00ff"],
  ["Red", "#ff0000"],
  ["Orange", "#ff7700"],
  ["Yellow", "#ffdd00"],
  ["Green", "#26d953"],
  ["Blue", "#0095ff"],
  ["Indigo", "#0015ff"]
];
const BLUE_PALETTES = ["sky", "ice", "powder", "aqua", "mist", "lagoon"];
const THEME_PALETTES = [
  ["arclight", "Arc Light"],
  ["arcpink", "Arc Pink"],
  ["arcgreen", "Arc Green"],
  ["arcdark", "Arc Dark"],
  ["arcdarkpure", "Arc Pure Dark"]
];
const arcColor = ([label, color]) => {
  const handle = ColorField.handleOf(color);
  return { label, background: ColorField.colorAt(handle, LIGHT_LIGHTNESS), handles: [handle] };
};
const capitalized = (name) => name.charAt(0).toUpperCase() + name.slice(1);
class SpacePresets {
  /**
   * The pages of swatches: Arc's nine colors, the six blue palettes, the palettes of the Arc themes.
   */
  static pages = Object.freeze([
    ARC_COLORS.map(arcColor),
    BLUE_PALETTES.map((name) => SpacePresets.#ofPalette(name, capitalized(name))),
    THEME_PALETTES.map(([name, label]) => SpacePresets.#ofPalette(name, label))
  ]);
  /**
   * @param color The color before the click.
   * @param preset The swatch clicked.
   * @returns The color with the handles of the preset; mode, intensity and grain stay.
   */
  static apply(color, preset) {
    const { v, scheme, intensity, grain } = color;
    return { v, scheme, intensity, grain, handles: preset.handles, ...preset.palette === void 0 ? {} : { preset: preset.palette } };
  }
  /**
   * @param palette A palette.
   * @returns The positions closest to its colors, one for each stop of its gradient.
   */
  static handlesOf({ gradient, space }) {
    const stops = gradient?.stops ?? [space];
    return (new Set(stops).size === 1 ? [space] : stops).map((stop) => ColorField.handleOf(stop));
  }
  static #ofPalette(name, label) {
    const palette = Palettes.byName(name);
    const background = palette.gradient === void 0 ? palette.space : Palettes.css(palette.gradient);
    return { label, background, handles: SpacePresets.handlesOf(palette), palette: name };
  }
}
export {
  SpacePresets
};
