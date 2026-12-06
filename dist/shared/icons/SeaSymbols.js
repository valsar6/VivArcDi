import { SEA_ANIMALS } from "./SeaAnimals.js";
import { SEA_THINGS } from "./SeaThings.js";
const GROUP = "Sea";
const SEA = [...SEA_ANIMALS, ...SEA_THINGS].map((symbol) => ({ ...symbol, group: GROUP }));
class SeaSymbols {
  /**
   * @returns The sea symbols, animals first, each in the group `Sea`.
   */
  static all() {
    return SEA;
  }
}
export {
  SeaSymbols
};
