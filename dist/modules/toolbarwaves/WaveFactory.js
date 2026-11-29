import { BreakingWave } from "./BreakingWave.js";
import { RippleWave } from "./RippleWave.js";
import { StillWaterWave } from "./StillWaterWave.js";
import { SwellWave } from "./SwellWave.js";
const BUILDERS = [
  () => new StillWaterWave(),
  () => new RippleWave(),
  () => new SwellWave(),
  () => new BreakingWave()
];
class WaveFactory {
  #waves;
  #defaults;
  /**
   * @param defaults - Vivaldi's default lists, which Still water writes without a backup.
   */
  constructor(defaults) {
    this.#defaults = defaults;
    this.#waves = BUILDERS.map((build) => build());
  }
  /** The part of the wave context that does not change: Vivaldi's defaults. */
  get context() {
    return { defaults: this.#defaults };
  }
  /**
   * @returns Every wave: Still water, Ripple, Swell, Breaking wave.
   */
  all() {
    return this.#waves;
  }
  /**
   * @param id - The id of a wave.
   * @returns The wave with that id.
   * @throws Error when no wave has the id.
   */
  byId(id) {
    const wave = this.#waves.find((candidate) => candidate.id === id);
    if (!wave) {
      throw new Error(`there is no wave "${id}"`);
    }
    return wave;
  }
  /**
   * @param lists - A pair of toolbar lists.
   * @returns The first wave whose table equals the lists, or null.
   */
  matching(lists) {
    return this.#waves.find((wave) => wave.matches(lists)) ?? null;
  }
}
export {
  WaveFactory
};
