import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import type { NoticeBoard } from '../../core/dom/Notices.js';
import type { Logger } from '../../core/support/Logger.js';
import { SPLIT_FAILED_TEXT } from '../../shared/linkmenu/SplitView.js';
import type { TabTiler } from '../../shared/tabs/TabTiler.js';
import type { TilingLayout } from '../../shared/tabs/TilingGroup.js';
import type { Edge } from './PageEdges.js';
import type { SavedPage, SavedPageTab } from './SavedPageTab.js';
import { SplitState } from './SplitState.js';
import type { SplitSnapshot } from './SplitState.js';

const LAYOUT_OF: Record<Edge, TilingLayout> = { left: 'row', right: 'row', top: 'column', bottom: 'column' };
const LEADING: readonly Edge[] = ['left', 'top'];

export interface SplitDropDependencies {
  state: Pick<SplitState, 'read'>;
  saved: Pick<SavedPageTab, 'open'>;
  tiler: Pick<TabTiler, 'tile' | 'join' | 'leave' | 'untile'>;
  tabs: Pick<BrowserTabs, 'activate'>;
  notices: Pick<NoticeBoard, 'show'>;
  logger: Logger;
}

function idOf(tab: chrome.tabs.Tab | undefined): number {
  if (tab?.id === undefined) {
    throw new Error('a tab of the drop has no id');
  }
  return tab.id;
}

export class SplitDrop {
  #deps: SplitDropDependencies;

  /**
   * Carries out a drop of a link or tile on an edge of the page: the page joins the split on screen, or
   * makes one with the page that was on screen.
   *
   * @param dependencies What it reads and writes.
   */
  constructor(dependencies: SplitDropDependencies) {
    this.#deps = dependencies;
  }

  /**
   * Does nothing when the edge is no longer allowed. A failure is logged, shown as an error notice, and what
   * the drop wrote is undone as far as it can be.
   *
   * @param page The dropped link or tile.
   * @param edge The edge it was dropped on.
   * @returns Resolves when the drop is done or has failed.
   */
  public async run(page: SavedPage, edge: Edge): Promise<void> {
    const { logger, notices } = this.#deps;
    try {
      const before = await this.#deps.state.read(page);
      if (!SplitState.allowed(before).includes(edge)) {
        logger.debug('the edge is no longer allowed: nothing dropped');
        return;
      }
      await this.#drop(page, edge, before);
    } catch (error) {
      logger.warn('could not drop the page on the edge', error);
      notices.show(SPLIT_FAILED_TEXT, 'error');
    }
  }

  async #drop(page: SavedPage, edge: Edge, before: SplitSnapshot): Promise<void> {
    const activeId = idOf(before.active);
    const dragged = before.dragged ?? (await this.#deps.saved.open(page));
    const draggedId = idOf(dragged);
    if (before.draggedGroup !== null) {
      await this.#deps.tiler.leave(before.draggedGroup, draggedId);
    }
    await this.#place(before, edge, activeId, draggedId);
  }

  async #place(before: SplitSnapshot, edge: Edge, activeId: number, draggedId: number): Promise<void> {
    const { tiler, tabs } = this.#deps;
    const { group } = before;
    try {
      if (group === null) {
        await tiler.tile(LEADING.includes(edge) ? [draggedId, activeId] : [activeId, draggedId], LAYOUT_OF[edge]);
      } else {
        await tiler.join(group, draggedId, LEADING.includes(edge) ? 'before' : 'after');
      }
      await tabs.activate(draggedId);
    } catch (error) {
      await this.#undo(group === null ? (): Promise<void> => tiler.untile([draggedId, activeId]) : (): Promise<void> => tiler.leave(group, draggedId));
      throw error;
    }
  }

  async #undo(undo: () => Promise<void>): Promise<void> {
    try {
      await undo();
    } catch (error) {
      this.#deps.logger.warn('could not undo the drop', error);
    }
  }
}
