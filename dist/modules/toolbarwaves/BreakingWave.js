import { ToolbarButtons } from "./ToolbarButtons.js";
import { WAVE_ICONS } from "./WaveIcons.js";
import { fitGroup, fullRow, SPACER_ROW, WaveStrategy } from "./WaveStrategy.js";
const BREAKING_LISTS = {
  before: [ToolbarButtons.spacer],
  after: [
    ToolbarButtons.flexibleSpacer,
    ToolbarButtons.workspace,
    ToolbarButtons.flexibleSpacer,
    ToolbarButtons.newTab
  ]
};
class BreakingWave extends WaveStrategy {
  id = "breaking-wave";
  name = "Breaking wave";
  italianName = "Cavallone";
  icon = WAVE_ICONS["breaking-wave"];
  preview = {
    before: [fitGroup(1)],
    after: [SPACER_ROW, fullRow(), SPACER_ROW, fullRow()]
  };
  replacesUserLists = true;
  lists(_context) {
    return BREAKING_LISTS;
  }
}
export {
  BreakingWave
};
