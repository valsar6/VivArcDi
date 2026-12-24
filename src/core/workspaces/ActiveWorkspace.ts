import type { BrowserTabs } from '../browser/BrowserTabs.js';
import type { Logger } from '../support/Logger.js';
import { InspectionTarget } from '../tabs/InspectionTarget.js';
import { TabData } from '../tabs/TabData.js';

export type ActiveWorkspaceTabs = Pick<BrowserTabs, 'query' | 'onActivated' | 'onUpdated' | 'onRemoved'>;

/** Called with the workspace to show, or null for the area outside any workspace. */
export type WorkspaceListener = (workspaceId: string | null) => void;

/** A workspace id; null outside the workspaces; undefined when it cannot be read. */
export type ShownReading = string | null | undefined;

/** Where the workspace Vivaldi shows is read from. */
export interface ShownSource {
  /** @returns The workspace Vivaldi shows now. */
  read(): ShownReading;
  /**
   * @param onChange Called when what `read` returns changes.
   * @returns A function that stops following.
   */
  follow(onChange: () => void): () => void;
}

/** The workspace a unit shows now, or null outside any workspace. */
export type ShownWorkspaceId = () => string | null;

/**
 * The one workspace state of a window: which workspace the header, the folders, the links and the
 * pinned tiles show. It is the one Vivaldi shows, or that of the active tab when that cannot be
 * read. The selected workspace stays through an inspection page and, on the active tab, through a
 * tab removal and a tab naming an unknown workspace, so the surfaces do not flicker in the middle
 * of a gesture.
 */
export class ActiveWorkspace {
  #tabs: ActiveWorkspaceTabs;
  #logger: Logger;
  #listed: (workspaceId: string) => boolean;
  #current: string | null = null;
  #generation = 0;
  #holds = 0;
  #listeners = new Set<WorkspaceListener>();
  #unsubscribe: Array<() => void> = [];
  #warnedUnlisted = false;
  #source: ShownSource | null = null;

  /**
   * Follows the workspace of the window and reports it when it changes.
   *
   * @param tabs Tabs API.
   * @param logger Logger for failures.
   * @param listed Says whether Vivaldi lists a workspace id; an id it does not list keeps the last
   * workspace. Every id is accepted when the list cannot be read.
   */
  constructor(tabs: ActiveWorkspaceTabs, logger: Logger, listed: (workspaceId: string) => boolean = () => true) {
    this.#tabs = tabs;
    this.#logger = logger;
    this.#listed = listed;
  }

  /**
   * Gives the source of the workspace Vivaldi shows. Call before `start`.
   *
   * @param source Reads and follows it.
   */
  public attach(source: ShownSource): void {
    this.#source = source;
  }

  /**
   * @returns The workspace to show, or null outside any workspace.
   */
  public get current(): string | null {
    return this.#current;
  }

  /**
   * Follows a change of the workspace.
   *
   * @param listener Called with the new workspace id, or null outside any workspace.
   * @returns A function that removes the listener.
   */
  public onChange(listener: WorkspaceListener): () => void {
    this.#listeners.add(listener);
    return () => void this.#listeners.delete(listener);
  }

  /**
   * Reads the workspace now, without reporting it, and starts following the tabs and the source.
   * Does nothing when it already follows them. Throws when a tab event is missing.
   */
  public async start(): Promise<void> {
    if (this.#unsubscribe.length > 0) {
      return;
    }
    this.#unsubscribe = [
      this.#tabs.onActivated(() => void this.refresh()),
      this.#tabs.onUpdated((_id, change) => {
        if ('vivExtData' in change) {
          void this.refresh();
        }
      }),
      this.#tabs.onRemoved(() => void this.refresh()),
      ...(this.#source === null ? [] : [this.#source.follow(() => void this.refresh())]),
    ];
    const workspace = await this.#read();
    if (workspace !== undefined) {
      this.#current = workspace;
    }
  }

  /**
   * Stops following the tabs and the source.
   */
  public stop(): void {
    this.#generation += 1;
    this.#unsubscribe.forEach((unsubscribe) => unsubscribe());
    this.#unsubscribe = [];
  }

  /**
   * Stops following the tabs while a gesture closes them, so the activation Vivaldi performs on
   * its own after a removal does not move the shown workspace. Reads that land from now on are
   * dropped until the matching `release`.
   */
  public hold(): void {
    this.#holds += 1;
    this.#generation += 1;
  }

  /**
   * Follows the tabs again after a `hold`, so a later activation changes the workspace as usual.
   */
  public release(): void {
    this.#holds = Math.max(0, this.#holds - 1);
  }

  /**
   * Reads the workspace and reports a change. Does nothing while held.
   */
  public async refresh(): Promise<void> {
    if (this.#holds > 0) {
      return;
    }
    const generation = ++this.#generation;
    const workspace = await this.#read();
    if (generation === this.#generation && workspace !== undefined && workspace !== this.#current) {
      this.#current = workspace;
      this.#listeners.forEach((listener) => listener(workspace));
    }
  }

  async #read(): Promise<ShownReading> {
    try {
      const [active] = await this.#tabs.query({ active: true, currentWindow: true });
      if (active !== undefined && InspectionTarget.is(active.url ?? active.pendingUrl)) {
        return undefined;
      }
      const shown = this.#source?.read();
      return this.#shows(shown) ? shown : this.#ofTab(active);
    } catch (error) {
      this.#logger.warn('could not read the active workspace', error);
      return undefined;
    }
  }

  #shows(reading: ShownReading): boolean {
    return reading === null || (reading !== undefined && this.#listed(reading));
  }

  #ofTab(tab: chrome.tabs.Tab | undefined): ShownReading {
    if (tab === undefined) {
      return undefined;
    }
    const workspace = TabData.of(tab);
    if (workspace !== null && !this.#listed(workspace)) {
      this.#warnUnlisted(workspace);
      return undefined;
    }
    return workspace;
  }

  #warnUnlisted(workspaceId: string): void {
    if (!this.#warnedUnlisted) {
      this.#warnedUnlisted = true;
      this.#logger.warn('the active tab names a workspace Vivaldi does not list', `${workspaceId}: keeping the last one`);
    }
  }
}
