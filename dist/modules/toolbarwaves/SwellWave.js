import { ToolbarButtons } from "./ToolbarButtons.js";
import { WAVE_ICONS } from "./WaveIcons.js";
import { fitGroup, fullRow, WaveStrategy } from "./WaveStrategy.js";
const BUTTONS_BELOW = 3;
const SWELL_LISTS = {
  before: [ToolbarButtons.workspace, ToolbarButtons.flexibleSpacer, ToolbarButtons.syncedTabs],
  after: [ToolbarButtons.flexibleSpacer, ToolbarButtons.tabsTrash, ToolbarButtons.flexibleSpacer, ToolbarButtons.newTab]
};
class SwellWave extends WaveStrategy {
  id = "swell";
  name = "Swell";
  italianName = "Flutto";
  icon = WAVE_ICONS.swell;
  preview = { before: [fullRow(), fitGroup(2)], after: [fitGroup(BUTTONS_BELOW), fullRow()] };
  replacesUserLists = true;
  lists(_context) {
    return SWELL_LISTS;
  }
}
export {
  SwellWave
};
