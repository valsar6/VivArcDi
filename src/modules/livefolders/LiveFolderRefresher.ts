import type { NoticeBoard } from '../../core/dom/Notices.js';
import type { Logger } from '../../core/support/Logger.js';
import { SerialTask } from '../../core/support/SerialTask.js';
import { GithubFailure, UNREACHABLE_REASON } from './GithubPullRequests.js';
import type { GithubPullRequests } from './GithubPullRequests.js';
import { ArchivedPullRequests } from './ArchivedPullRequests.js';
import type { Access, GithubConnection } from './GithubConnection.js';
import type { LiveFolder, LiveFolderStore } from './LiveFolderStore.js';

/** Calls a function again and again until it is stopped; replaceable in tests. */
export interface Ticker {
  every: (run: () => void, intervalMs: number) => () => void;
}

export interface RefresherDependencies {
  store: LiveFolderStore;
  github: Pick<GithubPullRequests, 'list'>;
  connection: Pick<GithubConnection, 'access' | 'afterRefusal' | 'forgetIf'>;
  /** Tells the user, once per discarded connection, that GitHub refused the connection. */
  notices: Pick<NoticeBoard, 'show'>;
  /** Called after a folder changed, so that its rows are drawn again. */
  changed: () => void;
  ticker: Ticker;
  intervalMs: number;
  logger: Logger;
  now?: () => number;
}

export const REFUSED_NOTICE = 'GitHub refused the connection: sign in again to use the live folders';

export const defaultTicker: Ticker = {
  every: (run, intervalMs) => {
    const handle = setInterval(run, intervalMs);
    return () => clearInterval(handle);
  },
};

export class LiveFolderRefresher {
  #deps: RefresherDependencies;
  #task: SerialTask;
  #pending = new Set<string>();
  #refreshAll = false;
  #active = false;
  #stopTicker: (() => void) | null = null;

  /**
   * Decides when the live folders refresh: at the start, every interval, and when the module asks
   * for one folder because the user opened it or changed its filters. Refreshes run one at a time,
   * so a timer and a click never race. The connection says which token to send; without a
   * connection a folder is emptied and no request is sent. A failed refresh, or a renewal that
   * gets no token, keeps the rows and sets the warning to the reason, which is logged without any
   * header. When GitHub refuses the token, the request is repeated once with the token the
   * connection offers; when the connection is discarded, the folders show `Connect GitHub` and
   * the window shows one notice. Pull requests the user archived stay hidden until GitHub says they changed.
   * A refresh changes only the rows, the archived rows, the warning and the refresh time, as saved
   * when GitHub answers, so a rename or an archive made in another window stays.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies: RefresherDependencies) {
    this.#deps = dependencies;
    this.#task = new SerialTask(
      () => this.#run(),
      (error) => this.#deps.logger.warn('could not refresh the live folders', LiveFolderRefresher.#reasonOf(error)),
    );
  }

  /**
   * Refreshes every folder now and then every interval.
   */
  public start(): void {
    this.#active = true;
    this.refreshAll();
    this.#stopTicker = this.#deps.ticker.every(() => this.refreshAll(), this.#deps.intervalMs);
  }

  /**
   * Stops the timer. A refresh that is running ends on its own.
   */
  public stop(): void {
    this.#active = false;
    this.#stopTicker?.();
    this.#stopTicker = null;
    this.#pending.clear();
    this.#refreshAll = false;
  }

  /**
   * Refreshes every live folder of every workspace.
   */
  public refreshAll(): void {
    this.#refreshAll = true;
    this.#task.request();
  }

  /**
   * Refreshes one live folder.
   *
   * @param folderId The id of the folder in the store.
   */
  public refresh(folderId: string): void {
    this.#pending.add(folderId);
    this.#task.request();
  }

  /**
   * @returns A promise settled when every requested refresh is over.
   */
  public idle(): Promise<void> {
    return this.#task.idle();
  }

  async #run(): Promise<void> {
    const { store } = this.#deps;
    const ids = this.#refreshAll ? store.all().map((folder) => folder.id) : [...this.#pending];
    this.#refreshAll = false;
    this.#pending.clear();
    for (const id of new Set(ids)) {
      await this.#refreshOne(id);
    }
  }

  async #refreshOne(id: string): Promise<void> {
    const { store, connection, changed } = this.#deps;
    const folder = store.find(id);
    if (folder === undefined) {
      return;
    }
    const access = await connection.access();
    if (access.answer === 'token') {
      await this.#load(folder, access.token);
    } else {
      this.#settle(id, access);
    }
    changed();
  }

  async #load(folder: LiveFolder, secret: string, repeated = false): Promise<void> {
    const { id, filters } = folder;
    const { store, github, now = Date.now } = this.#deps;
    try {
      const found = await github.list(filters, secret);
      const { rows, archived } = ArchivedPullRequests.apply(found, store.find(id)?.archived ?? {});
      store.update(id, { rows, archived, warning: null, needsReconnect: false, refreshedAt: now() });
    } catch (error) {
      if (error instanceof GithubFailure && error.refused) {
        await this.#unauthorized(folder, secret, repeated);
      } else {
        this.#warn(id, LiveFolderRefresher.#reasonOf(error));
      }
    }
  }

  async #unauthorized(folder: LiveFolder, secret: string, repeated: boolean): Promise<void> {
    if (repeated) {
      this.#refused(folder.id, secret);
    } else {
      await this.#repeat(folder, secret);
    }
  }

  async #repeat(folder: LiveFolder, refused: string): Promise<void> {
    const access = await this.#deps.connection.afterRefusal(refused);
    if (access.answer === 'token') {
      await this.#load(folder, access.token, true);
    } else {
      this.#settle(folder.id, access);
    }
  }

  #settle(id: string, access: Exclude<Access, { answer: 'token' }>): void {
    if (access.answer === 'unavailable') {
      this.#warn(id, access.reason);
      return;
    }
    this.#empty(id);
    if (access.answer === 'refused') {
      this.#tellRefused();
    }
  }

  #warn(id: string, reason: string): void {
    this.#deps.store.update(id, { warning: reason, needsReconnect: false });
    this.#deps.logger.warn('could not refresh a live folder', reason);
  }

  #tellRefused(): void {
    this.#deps.logger.warn('GitHub refused the connection: it was forgotten');
    this.#deps.notices.show(REFUSED_NOTICE, 'error');
  }

  #empty(id: string): void {
    this.#deps.store.update(id, { rows: [], warning: null, needsReconnect: false, archived: {} });
  }

  #refused(id: string, secret: string): void {
    const { connection, logger } = this.#deps;
    if (connection.forgetIf(secret)) {
      this.#empty(id);
      this.#tellRefused();
    } else if (this.#active) {
      logger.warn('GitHub refused a token that is no longer the stored one: refreshing again');
      this.refresh(id);
    }
  }

  static #reasonOf(error: unknown): string {
    return error instanceof GithubFailure ? error.message : UNREACHABLE_REASON;
  }
}
