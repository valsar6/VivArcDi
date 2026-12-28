import { Palettes } from '../../shared/look/Palettes.js';
import type { Palette } from '../../shared/look/Palettes.js';
import type { Handle, SpaceColor } from '../../shared/look/SpaceColor.js';
import { ColorField } from './ColorField.js';
import { LIGHT_LIGHTNESS } from './SpacePalette.js';

export interface Preset {
  /** What a screen reader says of the swatch. */
  readonly label: string;
  /** The CSS background of the swatch. */
  readonly background: string;
  readonly handles: readonly Handle[];
  /** The palette the preset keeps as it is; absent for one of Arc's colors, which is a position. */
  readonly palette?: string;
}

const ARC_COLORS: ReadonlyArray<readonly [string, string]> = [
  ['White', '#ffffff'],
  ['Pink', '#ff0080'],
  ['Purple', '#aa00ff'],
  ['Red', '#ff0000'],
  ['Orange', '#ff7700'],
  ['Yellow', '#ffdd00'],
  ['Green', '#26d953'],
  ['Blue', '#0095ff'],
  ['Indigo', '#0015ff'],
];
const BLUE_PALETTES = ['sky', 'ice', 'powder', 'aqua', 'mist', 'lagoon'];
const THEME_PALETTES: ReadonlyArray<readonly [string, string]> = [
  ['arclight', 'Arc Light'],
  ['arcpink', 'Arc Pink'],
  ['arcgreen', 'Arc Green'],
  ['arcdark', 'Arc Dark'],
  ['arcdarkpure', 'Arc Pure Dark'],
];

const arcColor = ([label, color]: readonly [string, string]): Preset => {
  const handle = ColorField.handleOf(color);
  return { label, background: ColorField.colorAt(handle, LIGHT_LIGHTNESS), handles: [handle] };
};

const capitalized = (name: string): string => name.charAt(0).toUpperCase() + name.slice(1);

export class SpacePresets {
  /**
   * The pages of swatches: Arc's nine colors, the six blue palettes, the palettes of the Arc themes.
   */
  public static readonly pages: ReadonlyArray<readonly Preset[]> = Object.freeze([
    ARC_COLORS.map(arcColor),
    BLUE_PALETTES.map((name) => SpacePresets.#ofPalette(name, capitalized(name))),
    THEME_PALETTES.map(([name, label]) => SpacePresets.#ofPalette(name, label)),
  ]);

  /**
   * @param color The color before the click.
   * @param preset The swatch clicked.
   * @returns The color with the handles of the preset; mode, intensity and grain stay.
   */
  public static apply(color: SpaceColor, preset: Preset): SpaceColor {
    const { v, scheme, intensity, grain } = color;
    return { v, scheme, intensity, grain, handles: preset.handles, ...(preset.palette === undefined ? {} : { preset: preset.palette }) };
  }

  /**
   * @param palette A palette.
   * @returns The positions closest to its colors, one for each stop of its gradient.
   */
  public static handlesOf({ gradient, space }: Palette): Handle[] {
    const stops = gradient?.stops ?? [space];
    return (new Set(stops).size === 1 ? [space] : stops).map((stop) => ColorField.handleOf(stop));
  }

  static #ofPalette(name: string, label: string): Preset {
    const palette = Palettes.byName(name);
    const background = palette.gradient === undefined ? palette.space : Palettes.css(palette.gradient);
    return { label, background, handles: SpacePresets.handlesOf(palette), palette: name };
  }
}
