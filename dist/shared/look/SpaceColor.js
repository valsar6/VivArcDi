const SCHEMES = ["auto", "light", "dark"];
const MAX_HANDLES = 3;
const FULL = 100;
const FORMAT_VERSION = 1;
const within = (value, top) => typeof value === "number" && value >= 0 && value <= top;
const recordOf = (value) => typeof value === "object" && value !== null ? value : {};
const isHandle = (value) => {
  const { x, y } = recordOf(value);
  return within(x, 1) && within(y, 1);
};
const areHandles = (value) => Array.isArray(value) && value.length > 0 && value.length <= MAX_HANDLES && value.every(isHandle);
class SpaceColors {
  /**
   * Reads the color of a workspace from a stored value.
   *
   * @param value A parsed JSON value.
   * @returns The color with the known members only, or null when it is not one, such as a color
   * written by a newer version.
   */
  static parse(value) {
    const { v, scheme, handles, intensity, grain, preset } = recordOf(value);
    const known = SCHEMES.find((name) => name === scheme);
    if (v !== FORMAT_VERSION || known === void 0 || !areHandles(handles) || !within(intensity, FULL) || !within(grain, FULL)) {
      return null;
    }
    return {
      v: FORMAT_VERSION,
      scheme: known,
      handles: handles.map(({ x, y }) => ({ x, y })),
      intensity,
      grain,
      ...typeof preset === "string" && preset !== "" ? { preset } : {}
    };
  }
}
export {
  FULL,
  MAX_HANDLES,
  SCHEMES,
  SpaceColors
};
