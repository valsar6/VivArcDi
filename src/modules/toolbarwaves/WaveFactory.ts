import { BreakingWave } from './BreakingWave.js';
import { RippleWave } from './RippleWave.js';
import { StillWaterWave } from './StillWaterWave.js';
import { SwellWave } from './SwellWave.js';
import type { ToolbarLists, WaveContext, WaveId, WaveStrategy } from './WaveStrategy.js';

const BUILDERS: ReadonlyArray<() => WaveStrategy> = [
  (): WaveStrategy => new StillWaterWave(),
  (): WaveStrategy => new RippleWave(),
  (): WaveStrategy => new SwellWave(),
  (): WaveStrategy => new BreakingWave(),
];

/** Builds the waves in display order and finds one by id or by the lists it writes. */
export class WaveFactory {
  readonly #waves: readonly WaveStrategy[];
  readonly #defaults: ToolbarLists;

  /**
   * @param defaults - Vivaldi's default lists, which Still water writes without a backup.
   */
  constructor(defaults: ToolbarLists) {
    this.#defaults = defaults;
    this.#waves = BUILDERS.map((build) => build());
  }

  /** The part of the wave context that does not change: Vivaldi's defaults. */
  public get context(): Pick<WaveContext, 'defaults'> {
    return { defaults: this.#defaults };
  }

  /**
   * @returns Every wave: Still water, Ripple, Swell, Breaking wave.
   */
  public all(): readonly WaveStrategy[] {
    return this.#waves;
  }

  /**
   * @param id - The id of a wave.
   * @returns The wave with that id.
   * @throws Error when no wave has the id.
   */
  public byId(id: WaveId): WaveStrategy {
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
  public matching(lists: ToolbarLists): WaveStrategy | null {
    return this.#waves.find((wave) => wave.matches(lists)) ?? null;
  }
}
