import { ListComposer } from './ListComposer.js';
import { LAYOUT_BUTTONS } from './ToolbarButtons.js';

/** The id of a wave. */
export type WaveId = 'still-water' | 'ripple' | 'swell' | 'breaking-wave';

/** The two toolbar lists: the buttons above (`tabbar_before`) and below (`tabbar_after`) the tab strip. */
export interface ToolbarLists {
  readonly before: readonly string[];
  readonly after: readonly string[];
}

/** What a wave may need to decide its lists. */
export interface WaveContext {
  readonly backup: ToolbarLists | null;
  readonly defaults: ToolbarLists;
}

/** A row of a preview: a full-width row, a group of small buttons or a vertical spacer. */
export interface PreviewRow {
  readonly kind: 'row' | 'group' | 'spacer';
  readonly width: 'full' | 'fit';
  readonly items: number;
}

/** The rows above and below the tab strip, in the order of each toolbar. */
export interface PreviewShape {
  readonly before: readonly PreviewRow[];
  readonly after: readonly PreviewRow[];
}

/**
 * Builds a full-width row.
 * @param items - The buttons in the row.
 * @returns The preview row.
 */
export function fullRow(items = 1): PreviewRow {
  return { kind: 'row', width: 'full', items };
}

/**
 * Builds a group of small buttons.
 * @param items - The buttons in the group.
 * @returns The preview row.
 */
export function fitGroup(items: number): PreviewRow {
  return { kind: 'group', width: 'fit', items };
}

/** A flexible spacer alone in its row. */
export const SPACER_ROW: PreviewRow = { kind: 'spacer', width: 'full', items: 1 };

const LAYOUT = new ListComposer(new Set(LAYOUT_BUTTONS));

const NO_LISTS: ToolbarLists = { before: [], after: [] };
const NO_CONTEXT: WaveContext = { backup: null, defaults: NO_LISTS };

const sameList = (left: readonly string[], right: readonly string[]): boolean =>
  left.length === right.length && left.every((id, index) => id === right[index]);

/** A wave: what it is called, how it looks and the toolbar lists it writes. */
export abstract class WaveStrategy {
  /** The id of the wave. */
  public abstract readonly id: WaveId;
  /** The English name. */
  public abstract readonly name: string;
  /** The Italian name. */
  public abstract readonly italianName: string;
  /** The inline SVG icon. */
  public abstract readonly icon: string;
  /** The preview of the toolbars the wave gives. */
  public abstract readonly preview: PreviewShape;

  /**
   * The lists the wave writes.
   * @param context - The backup and Vivaldi's defaults.
   * @returns The lists above and below the tab strip.
   */
  public abstract lists(context: WaveContext): ToolbarLists;

  /** Whether choosing the wave overwrites the lists of the user, which then need a backup. */
  public abstract get replacesUserLists(): boolean;

  /**
   * Compares the layout buttons of a pair of lists, in order, with the table of the wave; other buttons are ignored.
   * @param lists - The lists to compare.
   * @returns True when the layout buttons of both lists are equal to the wave's own.
   */
  public matches(lists: ToolbarLists): boolean {
    const own = this.lists(NO_CONTEXT);
    const { before, after } = LAYOUT.layoutOf(lists);
    return sameList(own.before, before) && sameList(own.after, after);
  }
}
