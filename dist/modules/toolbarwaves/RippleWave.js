import { ToolbarButtons } from "./ToolbarButtons.js";
import { WAVE_ICONS } from "./WaveIcons.js";
import { fitGroup, fullRow, WaveStrategy } from "./WaveStrategy.js";
const BUTTONS_IN_GROUP = 3;
const RIPPLE_LISTS = {
  before: [ToolbarButtons.workspace, ToolbarButtons.flexibleSpacer, ToolbarButtons.tabsTrash, ToolbarButtons.tabButton],
  after: []
};
class RippleWave extends WaveStrategy {
  id = "ripple";
  name = "Ripple";
  italianName = "Increspatura";
  icon = WAVE_ICONS.ripple;
  preview = { before: [fullRow(), fitGroup(BUTTONS_IN_GROUP)], after: [] };
  replacesUserLists = true;
  lists(_context) {
    return RIPPLE_LISTS;
  }
}
export {
  RippleWave
};
