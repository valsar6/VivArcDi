import type { BrowserRuntime } from '../../core/browser/BrowserRuntime.js';
import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import { TilingGroups } from '../../shared/tabs/TilingGroup.js';
import type { TilingGroup } from '../../shared/tabs/TilingGroup.js';
import type { Edge } from './PageEdges.js';
import type { SavedPage, SavedPageTab } from './SavedPageTab.js';

const MAX_PAGES = 4;
const ALL_EDGES: readonly Edge[] = ['left', 'right', 'top', 'bottom'];
const EDGES_OF_LAYOUT: Record<TilingGroup['layout'], readonly Edge[]> = {
  row: ['left', 'right'],
  column: ['top', 'bottom'],
};

export interface SplitSnapshot {
  /** The active tab of the window: the page on screen. */
  readonly active: chrome.tabs.Tab | undefined;
  /** Every tab of the window. */
  readonly tabs: readonly chrome.tabs.Tab[];
  /** The `vivExtData` text of the window. */
  readonly windowData: string | undefined;
  /** The split of the active tab, or null when it is alone. */
  readonly group: TilingGroup | null;
  /** The tab of the dragged link or tile, or undefined when it has none. */
  readonly dragged: chrome.tabs.Tab | undefined;
  /** The split of the dragged tab, or null. */
  readonly draggedGroup: TilingGroup | null;
}

export interface SplitStateDependencies {
  tabs: Pick<BrowserTabs, 'query'>;
  runtime: Pick<BrowserRuntime, 'currentWindowData'>;
  saved: Pick<SavedPageTab, 'find'>;
}

export class SplitState {
  #deps: SplitStateDependencies;

  /**
   * Reads what a drop depends on: the page on screen, its split and the tab of the dragged item.
   *
   * @param dependencies Where the tabs, the window data and the tab of a page come from.
   */
  constructor(dependencies: SplitStateDependencies) {
    this.#deps = dependencies;
  }

  /**
   * @param snapshot A read of the window.
   * @returns The edges where the dragged page may be dropped; empty when no drop is allowed.
   */
  public static allowed(snapshot: SplitSnapshot): readonly Edge[] {
    const { active, group, dragged } = snapshot;
    if (active?.id === undefined || dragged?.id === active.id) {
      return [];
    }
    return group === null ? ALL_EDGES : SplitState.#edgesOf(group, dragged);
  }

  /**
   * @param snapshot A read of the window.
   * @returns The number of pages on screen.
   */
  public static pagesOn(snapshot: SplitSnapshot): number {
    return snapshot.group?.tabs.length ?? 1;
  }

  /**
   * @param page The dragged link or tile.
   * @returns The state of the window now.
   */
  public async read(page: SavedPage): Promise<SplitSnapshot> {
    const [tabs, windowData] = await Promise.all([this.#deps.tabs.query({ currentWindow: true }), this.#deps.runtime.currentWindowData()]);
    const active = tabs.find((tab) => tab.active);
    const dragged = await this.#deps.saved.find(page);
    return {
      active,
      tabs,
      windowData,
      group: active === undefined ? null : TilingGroups.of(active, tabs, windowData),
      dragged,
      draggedGroup: dragged === undefined ? null : TilingGroups.of(dragged, tabs, windowData),
    };
  }

  static #edgesOf(group: TilingGroup, dragged: chrome.tabs.Tab | undefined): readonly Edge[] {
    const inside = dragged?.id !== undefined && group.tabs.includes(dragged.id);
    return group.tabs.length >= MAX_PAGES || inside || !group.plain ? [] : EDGES_OF_LAYOUT[group.layout];
  }
}
