import { SerialTask } from "../../core/support/SerialTask.js";
import { GithubFailure, UNREACHABLE_REASON } from "./GithubPullRequests.js";
import { ArchivedPullRequests } from "./ArchivedPullRequests.js";
const REFUSED_NOTICE = "GitHub refused the connection: sign in again to use the live folders";
const defaultTicker = {
  every: (run, intervalMs) => {
    const handle = setInterval(run, intervalMs);
    return () => clearInterval(handle);
  }
};
class LiveFolderRefresher {
  #deps;
  #task;
  #pending = /* @__PURE__ */ new Set();
  #refreshAll = false;
  #active = false;
  #stopTicker = null;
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
  constructor(dependencies) {
    this.#deps = dependencies;
    this.#task = new SerialTask(
      () => this.#run(),
      (error) => this.#deps.logger.warn("could not refresh the live folders", LiveFolderRefresher.#reasonOf(error))
    );
  }
  /**
   * Refreshes every folder now and then every interval.
   */
  start() {
    this.#active = true;
    this.refreshAll();
    this.#stopTicker = this.#deps.ticker.every(() => this.refreshAll(), this.#deps.intervalMs);
  }
  /**
   * Stops the timer. A refresh that is running ends on its own.
   */
  stop() {
    this.#active = false;
    this.#stopTicker?.();
    this.#stopTicker = null;
    this.#pending.clear();
    this.#refreshAll = false;
  }
  /**
   * Refreshes every live folder of every workspace.
   */
  refreshAll() {
    this.#refreshAll = true;
    this.#task.request();
  }
  /**
   * Refreshes one live folder.
   *
   * @param folderId The id of the folder in the store.
   */
  refresh(folderId) {
    this.#pending.add(folderId);
    this.#task.request();
  }
  /**
   * @returns A promise settled when every requested refresh is over.
   */
  idle() {
    return this.#task.idle();
  }
  async #run() {
    const { store } = this.#deps;
    const ids = this.#refreshAll ? store.all().map((folder) => folder.id) : [...this.#pending];
    this.#refreshAll = false;
    this.#pending.clear();
    for (const id of new Set(ids)) {
      await this.#refreshOne(id);
    }
  }
  async #refreshOne(id) {
    const { store, connection, changed } = this.#deps;
    const folder = store.find(id);
    if (folder === void 0) {
      return;
    }
    const access = await connection.access();
    if (access.answer === "token") {
      await this.#load(folder, access.token);
    } else {
      this.#settle(id, access);
    }
    changed();
  }
  async #load(folder, secret, repeated = false) {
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
  async #unauthorized(folder, secret, repeated) {
    if (repeated) {
      this.#refused(folder.id, secret);
    } else {
      await this.#repeat(folder, secret);
    }
  }
  async #repeat(folder, refused) {
    const access = await this.#deps.connection.afterRefusal(refused);
    if (access.answer === "token") {
      await this.#load(folder, access.token, true);
    } else {
      this.#settle(folder.id, access);
    }
  }
  #settle(id, access) {
    if (access.answer === "unavailable") {
      this.#warn(id, access.reason);
      return;
    }
    this.#empty(id);
    if (access.answer === "refused") {
      this.#tellRefused();
    }
  }
  #warn(id, reason) {
    this.#deps.store.update(id, { warning: reason, needsReconnect: false });
    this.#deps.logger.warn("could not refresh a live folder", reason);
  }
  #tellRefused() {
    this.#deps.logger.warn("GitHub refused the connection: it was forgotten");
    this.#deps.notices.show(REFUSED_NOTICE, "error");
  }
  #empty(id) {
    this.#deps.store.update(id, { rows: [], warning: null, needsReconnect: false, archived: {} });
  }
  #refused(id, secret) {
    const { connection, logger } = this.#deps;
    if (connection.forgetIf(secret)) {
      this.#empty(id);
      this.#tellRefused();
    } else if (this.#active) {
      logger.warn("GitHub refused a token that is no longer the stored one: refreshing again");
      this.refresh(id);
    }
  }
  static #reasonOf(error) {
    return error instanceof GithubFailure ? error.message : UNREACHABLE_REASON;
  }
}
export {
  LiveFolderRefresher,
  REFUSED_NOTICE,
  defaultTicker
};
