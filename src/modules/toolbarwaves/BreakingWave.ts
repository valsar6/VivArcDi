import { ToolbarButtons } from './ToolbarButtons.js';
import { WAVE_ICONS } from './WaveIcons.js';
import type { PreviewShape, ToolbarLists, WaveContext, WaveId } from './WaveStrategy.js';
import { fitGroup, fullRow, SPACER_ROW, WaveStrategy } from './WaveStrategy.js';

const BUTTONS_BELOW = 3;

const BREAKING_LISTS: ToolbarLists = {
  before: [ToolbarButtons.spacer],
  after: [
    ToolbarButtons.flexibleSpacer,
    ToolbarButtons.tabsTrash,
    ToolbarButtons.flexibleSpacer,
    ToolbarButtons.workspace,
    ToolbarButtons.flexibleSpacer,
    ToolbarButtons.newTab,
  ],
};

/** Breaking wave: every button below the tab strip. */
export class BreakingWave extends WaveStrategy {
  public readonly id: WaveId = 'breaking-wave';
  public readonly name = 'Breaking wave';
  public readonly italianName = 'Cavallone';
  public readonly icon = WAVE_ICONS['breaking-wave'];
  public readonly preview: PreviewShape = {
    before: [fitGroup(1)],
    after: [fitGroup(BUTTONS_BELOW), fullRow(), SPACER_ROW, fullRow()],
  };

  public readonly replacesUserLists = true;

  public lists(_context: WaveContext): ToolbarLists {
    return BREAKING_LISTS;
  }
}
