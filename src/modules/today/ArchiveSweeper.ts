import type { BrowserTabs } from '../../core/browser/BrowserTabs.js';
import type { NoticeBoard } from '../../core/dom/Notices.js';
import type { Logger } from '../../core/support/Logger.js';
import { TabData } from '../../core/tabs/TabData.js';
import type { WorkspaceTabs } from '../../core/workspaces/WorkspaceTabs.js';
import { ActivityClock } from './ActivityClock.js';
import type { ActivityStamps } from './ActivityStamps.js';
import type { ArchiveEntry, ArchiveStore } from './ArchiveStore.js';
import { TodayTabPolicy } from './TodayTabPolicy.js';

export type SweepTabs = Pick<BrowserTabs, 'query' | 'remove' | 'update'>;

type IdentifiedTab = chrome.tabs.Tab & { id: number };

export type RepeatTimer = (run: () => void, intervalMs: number) => () => void;

export interface SweeperDependencies {
  tabs: SweepTabs;
  store: Pick<ArchiveStore, 'add'>;
  stamps: Pick<ActivityStamps, 'stamp'>;
  /** How long a Today tab may stay inactive, in milliseconds. */
  limitMs: number;
  /** The current time in milliseconds. */
  now: () => number;
  /** Runs a job at a fixed interval; returns a function that stops it. */
  repeat: RepeatTimer;
  /** Where the user is told that tabs stay open. */
  notices: Pick<NoticeBoard, 'once'>;
  logger: Logger;
  /** Opens the blank tab that keeps the window and workspace alive when Clear closes every tab. */
  blank: Pick<WorkspaceTabs, 'open'>;
  /** The workspace Vivaldi shows; null when it shows none. */
  shown: () => string | null;
}

const SWEEP_INTERVAL_MS = 60_000;
const KEPT_KEY = 'today-archive-kept';
const KEPT_TEXT = 'Today tabs stay open: VivArcDi cannot save the archive';

/**
 * Runs a job with `setInterval`.
 *
 * @param run The job.
 * @param intervalMs Milliseconds between runs; the first run comes after one interval.
 * @returns A function that stops the runs.
 */
export const repeatEvery: RepeatTimer = (run, intervalMs) => {
  const handle = setInterval(run, intervalMs);
  return () => clearInterval(handle);
};

export class ArchiveSweeper {
  #deps: SweeperDependencies;
  #queue: Promise<void> = Promise.resolve();
  #cancel: (() => void) | null = null;

  /**
   * Closes Today tabs into the archive: once a minute those inactive for too long, and on request
   * every Today tab of the current workspace. A tab is saved to the archive before it is closed,
   * so a tab whose entry cannot be saved stays open.
   *
   * @param dependencies Everything the sweeper collaborates with.
   */
  constructor(dependencies: SweeperDependencies) {
    this.#deps = dependencies;
  }

  /**
   * Sweeps a minute from now and then once a minute.
   */
  public start(): void {
    this.#cancel ??= this.#deps.repeat(() => void this.sweep(), SWEEP_INTERVAL_MS);
  }

  /**
   * Stops sweeping.
   */
  public stop(): void {
    this.#cancel?.();
    this.#cancel = null;
  }

  /**
   * Archives every Today tab of this window inactive past the limit. A tab never stamped is
   * stamped instead, so that its time starts now.
   *
   * @returns Settles once the sweep is over; sweeps and clears run one at a time.
   */
  public sweep(): Promise<void> {
    return this.#enqueue(() => this.#sweepNow());
  }

  /**
   * Archives now, whatever their age, the Today tabs of the shown workspace. When the active tab
   * is one of them, another tab of the workspace is shown first, or a blank one is opened when none
   * would stay open; otherwise no tab is activated or opened.
   *
   * @returns Settles once the tabs are archived.
   */
  public clear(): Promise<void> {
    return this.#enqueue(() => this.#clearNow());
  }

  #enqueue(job: () => Promise<void>): Promise<void> {
    this.#queue = this.#queue.then(job).catch((error: unknown) => this.#deps.logger.warn('the archive sweep failed', error));
    return this.#queue;
  }

  async #sweepNow(): Promise<void> {
    const now = this.#deps.now();
    const stale: IdentifiedTab[] = [];
    for (const tab of (await this.#windowTabs()).filter((candidate) => TodayTabPolicy.isArchivable(candidate))) {
      const lastActive = ActivityClock.lastActiveOf(tab);
      if (lastActive === null) {
        await this.#deps.stamps.stamp(tab.id);
      } else if (now - lastActive >= this.#deps.limitMs) {
        stale.push(tab);
      }
    }
    await this.#archive(stale);
  }

  async #clearNow(): Promise<void> {
    const windowTabs = await this.#windowTabs();
    const active = windowTabs.find((tab) => tab.active);
    if (active === undefined) {
      return;
    }
    const workspace = this.#deps.shown();
    const closing = windowTabs.filter((tab) => TodayTabPolicy.isClearable(tab) && TabData.of(tab) === workspace);
    if (!closing.includes(active)) {
      await this.#archive(closing);
      return;
    }
    const staying = windowTabs.filter((tab) => TabData.of(tab) === workspace && !closing.includes(tab));
    const nearest = ArchiveSweeper.#nearestTo(active, staying, windowTabs);
    await this.#archive(closing, nearest === undefined ? (): Promise<chrome.tabs.Tab | undefined> => this.#deps.blank.open(null, workspace, {}, active.windowId) : (): Promise<undefined> => this.#show(nearest));
  }

  async #show(tab: IdentifiedTab): Promise<undefined> {
    await this.#deps.tabs.update(tab.id, { active: true });
    return undefined;
  }

  static #nearestTo(active: chrome.tabs.Tab, candidates: IdentifiedTab[], windowTabs: chrome.tabs.Tab[]): IdentifiedTab | undefined {
    const position = windowTabs.indexOf(active);
    const distance = (tab: IdentifiedTab): number => Math.abs(windowTabs.indexOf(tab) - position);
    return candidates.reduce<IdentifiedTab | undefined>((best, tab) => (best === undefined || distance(tab) < distance(best) ? tab : best), undefined);
  }

  async #windowTabs(): Promise<IdentifiedTab[]> {
    const windowTabs = await this.#deps.tabs.query({ currentWindow: true });
    return windowTabs.filter((tab): tab is IdentifiedTab => tab.id !== undefined);
  }

  async #archive(tabs: IdentifiedTab[], beforeClose?: () => Promise<chrome.tabs.Tab | undefined>): Promise<void> {
    if (tabs.length === 0) {
      return;
    }
    const archivedAt = this.#deps.now();
    const outcome = await this.#deps.store.add(tabs.map((tab) => ArchiveSweeper.#entryOf(tab, archivedAt)));
    if (outcome !== 'saved') {
      this.#deps.logger.warn(`could not save to the archive (${outcome}): the tabs stay open`);
      this.#deps.notices.once(KEPT_KEY, KEPT_TEXT, 'error');
      return;
    }
    let blank: chrome.tabs.Tab | undefined;
    try {
      blank = await beforeClose?.();
    } catch (error) {
      this.#deps.logger.warn('could not show another tab or open a blank one: the Today tabs stay open', error);
      return;
    }
    for (const tab of tabs) {
      await this.#deps.tabs.remove(tab.id).catch((error: unknown) => this.#deps.logger.warn(`could not close tab ${tab.id}`, error));
    }
    if (blank?.id !== undefined) {
      await this.#deps.tabs.update(blank.id, { active: true }).catch((error: unknown) => this.#deps.logger.warn('could not show the blank tab', error));
    }
  }

  static #entryOf(tab: chrome.tabs.Tab, archivedAt: number): ArchiveEntry {
    const url = tab.url ?? '';
    return { url, title: tab.title ?? url, favIconUrl: tab.favIconUrl ?? null, workspace: TabData.of(tab), archivedAt };
  }
}
