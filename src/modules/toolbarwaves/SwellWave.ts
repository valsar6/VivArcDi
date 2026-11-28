import { ToolbarButtons } from './ToolbarButtons.js';
import { WAVE_ICONS } from './WaveIcons.js';
import type { PreviewShape, ToolbarLists, WaveContext, WaveId } from './WaveStrategy.js';
import { fitGroup, fullRow, WaveStrategy } from './WaveStrategy.js';

const BUTTONS_BELOW = 3;

const SWELL_LISTS: ToolbarLists = {
  before: [ToolbarButtons.workspace, ToolbarButtons.flexibleSpacer, ToolbarButtons.syncedTabs],
  after: [ToolbarButtons.flexibleSpacer, ToolbarButtons.tabsTrash, ToolbarButtons.flexibleSpacer, ToolbarButtons.newTab],
};

/** Swell: the buttons split around the tab strip. */
export class SwellWave extends WaveStrategy {
  public readonly id: WaveId = 'swell';
  public readonly name = 'Swell';
  public readonly italianName = 'Flutto';
  public readonly icon = WAVE_ICONS.swell;
  public readonly preview: PreviewShape = { before: [fullRow(), fitGroup(2)], after: [fitGroup(BUTTONS_BELOW), fullRow()] };

  public readonly replacesUserLists = true;

  public lists(_context: WaveContext): ToolbarLists {
    return SWELL_LISTS;
  }
}
