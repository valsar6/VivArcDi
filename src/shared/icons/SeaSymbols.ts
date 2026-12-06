import type { IconSymbol } from './IconSymbols.js';
import { SEA_ANIMALS } from './SeaAnimals.js';
import { SEA_THINGS } from './SeaThings.js';

const GROUP = 'Sea';

const SEA: readonly IconSymbol[] = [...SEA_ANIMALS, ...SEA_THINGS].map((symbol) => ({ ...symbol, group: GROUP }));

export class SeaSymbols {
  /**
   * @returns The sea symbols, animals first, each in the group `Sea`.
   */
  public static all(): readonly IconSymbol[] {
    return SEA;
  }
}
