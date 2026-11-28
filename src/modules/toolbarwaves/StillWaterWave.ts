import { WAVE_ICONS } from './WaveIcons.js';
import type { PreviewShape, ToolbarLists, WaveContext, WaveId } from './WaveStrategy.js';
import { fitGroup, fullRow, WaveStrategy } from './WaveStrategy.js';

/** Still water: the toolbars as they were, from the backup or else Vivaldi's defaults. */
export class StillWaterWave extends WaveStrategy {
  public readonly id: WaveId = 'still-water';
  public readonly name = 'Still water';
  public readonly italianName = "Specchio d'acqua";
  public readonly icon = WAVE_ICONS['still-water'];
  public readonly preview: PreviewShape = { before: [fullRow()], after: [fullRow(), fitGroup(2)] };

  public readonly replacesUserLists = false;

  public lists(context: WaveContext): ToolbarLists {
    return context.backup ?? context.defaults;
  }

  public override matches(_lists: ToolbarLists): boolean {
    return false;
  }
}
