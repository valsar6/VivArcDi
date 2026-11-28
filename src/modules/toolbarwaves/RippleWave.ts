import { ToolbarButtons } from './ToolbarButtons.js';
import { WAVE_ICONS } from './WaveIcons.js';
import type { PreviewShape, ToolbarLists, WaveContext, WaveId } from './WaveStrategy.js';
import { fitGroup, fullRow, WaveStrategy } from './WaveStrategy.js';

const BUTTONS_IN_GROUP = 3;

const RIPPLE_LISTS: ToolbarLists = {
  before: [ToolbarButtons.workspace, ToolbarButtons.flexibleSpacer, ToolbarButtons.tabsTrash, ToolbarButtons.tabButton],
  after: [],
};

/** Ripple: every button above the tab strip. */
export class RippleWave extends WaveStrategy {
  public readonly id: WaveId = 'ripple';
  public readonly name = 'Ripple';
  public readonly italianName = 'Increspatura';
  public readonly icon = WAVE_ICONS.ripple;
  public readonly preview: PreviewShape = { before: [fullRow(), fitGroup(BUTTONS_IN_GROUP)], after: [] };

  public readonly replacesUserLists = true;

  public lists(_context: WaveContext): ToolbarLists {
    return RIPPLE_LISTS;
  }
}
