import { WAVE_ICONS } from "./WaveIcons.js";
import { fitGroup, fullRow, WaveStrategy } from "./WaveStrategy.js";
class StillWaterWave extends WaveStrategy {
  id = "still-water";
  name = "Still water";
  italianName = "Specchio d'acqua";
  icon = WAVE_ICONS["still-water"];
  preview = { before: [fullRow()], after: [fullRow(), fitGroup(2)] };
  replacesUserLists = false;
  lists(context) {
    return context.backup ?? context.defaults;
  }
  matches(_lists) {
    return false;
  }
}
export {
  StillWaterWave
};
