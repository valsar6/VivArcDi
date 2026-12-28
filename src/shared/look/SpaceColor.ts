export const SCHEMES = ['auto', 'light', 'dark'] as const;

export type Scheme = (typeof SCHEMES)[number];

export interface Handle {
  /** From 0 at the left of the color area to 1 at its right. */
  readonly x: number;
  /** From 0 at the top of the color area to 1 at its bottom. */
  readonly y: number;
}

export interface SpaceColor {
  readonly v: 1;
  readonly scheme: Scheme;
  /** From one to three handles, in the order of the gradient. */
  readonly handles: readonly Handle[];
  /** From 0 to 100. */
  readonly intensity: number;
  /** From 0 to 100. */
  readonly grain: number;
  /** The name of a palette kept as it is until a handle moves. */
  readonly preset?: string;
}

export const MAX_HANDLES = 3;
export const FULL = 100;

const FORMAT_VERSION = 1;

const within = (value: unknown, top: number): value is number => typeof value === 'number' && value >= 0 && value <= top;

const recordOf = (value: unknown): Record<string, unknown> => (typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {});

const isHandle = (value: unknown): boolean => {
  const { x, y } = recordOf(value);
  return within(x, 1) && within(y, 1);
};

const areHandles = (value: unknown): value is Handle[] => Array.isArray(value) && value.length > 0 && value.length <= MAX_HANDLES && value.every(isHandle);

export class SpaceColors {
  /**
   * Reads the color of a workspace from a stored value.
   *
   * @param value A parsed JSON value.
   * @returns The color with the known members only, or null when it is not one, such as a color
   * written by a newer version.
   */
  public static parse(value: unknown): SpaceColor | null {
    const { v, scheme, handles, intensity, grain, preset } = recordOf(value);
    const known = SCHEMES.find((name) => name === scheme);
    if (v !== FORMAT_VERSION || known === undefined || !areHandles(handles) || !within(intensity, FULL) || !within(grain, FULL)) {
      return null;
    }
    return {
      v: FORMAT_VERSION,
      scheme: known,
      handles: handles.map(({ x, y }) => ({ x, y })),
      intensity,
      grain,
      ...(typeof preset === 'string' && preset !== '' ? { preset } : {}),
    };
  }
}
