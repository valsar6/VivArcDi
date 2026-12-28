import type { Handle } from '../../shared/look/SpaceColor.js';
import { ColorMath } from './ColorMath.js';

const TURN = 360;

export class ColorField {
  /**
   * The color area goes through the hues from left to right and from full color at the top to grey
   * at the bottom.
   *
   * @param handle A position in the area.
   * @param lightness The lightness of the area, from 0 to 1.
   * @returns The color at that position, as `#rrggbb`.
   */
  public static colorAt({ x, y }: Handle, lightness: number): string {
    return ColorMath.hex({ hue: x * TURN, saturation: 1 - y, lightness });
  }

  /**
   * @param color A color as `#rrggbb`.
   * @returns The position in the area with the same hue and saturation.
   */
  public static handleOf(color: string): Handle {
    const { hue, saturation } = ColorMath.hsl(color);
    return { x: hue / TURN, y: 1 - Math.min(1, saturation) };
  }
}
