import type { Logger } from '../../core/support/Logger.js';
import type { WorkspaceNames } from '../../core/workspaces/WorkspaceNames.js';
import type { MenuResult } from '../../shared/spaces/MenuCommand.js';
import type { MissingSpaces } from './MissingSpaces.js';
import type { SpaceBase } from './SpaceBase.js';
import type { SpaceEntry } from './SpaceEntry.js';
import type { SpaceIds } from './SpaceIds.js';
import type { SpaceList } from './SpaceList.js';
import { SpaceMerge } from './SpaceMerge.js';
import type { LocalSpace, SpacePlan, SpaceRename } from './SpaceMerge.js';
import { QUIET_RETRY_MS, RetrySchedule } from './RetrySchedule.js';
import type { SpaceRenamer } from './WorkspaceRenamer.js';
import type { SyncBase } from './SyncBase.js';
import { SyncNames } from './SyncNames.js';
import type { SyncStore } from './SyncStore.js';

export interface SpaceSyncParts {
  names: Pick<WorkspaceNames, 'entries'>;
  ids: Pick<SpaceIds, 'fresh' | 'syncIdOf' | 'isDetached' | 'link' | 'detach'>;
  list: Pick<SpaceList, 'read' | 'write'>;
  base: Pick<SpaceBase, 'get' | 'set'>;
  pinnedBase: Pick<SyncBase, 'rename'>;
  store: Pick<SyncStore, 'renameSpace'>;
  creator: { create: (name: string) => Promise<MenuResult> };
  renamer: SpaceRenamer;
  missing: Pick<MissingSpaces, 'announce'>;
  /** Asks for another pass at the next quiet moment, after `delayMs` milliseconds. */
  retry: (delayMs: number) => void;
  logger: Logger;
}

export class SpaceSync {
  #parts: SpaceSyncParts;
  #schedule = new RetrySchedule();
  #missing: string[] = [];
  #warnedRename = false;
  #warnedRebuild = false;
  #warnedTaken = new Set<string>();

  /**
   * Keeps the list of workspaces the same on every computer: merges the workspaces here with the
   * list in the sync store, writes what changed here to the store, creates the workspaces this
   * computer lacks and follows renames made elsewhere. A workspace deleted elsewhere is never
   * deleted here. When Vivaldi's menu cannot be driven, another pass is asked for after a capped
   * backoff, and the missing workspaces are named once when the attempts are spent. A list that
   * went missing from the store is written again from the workspaces here, forgetting none, and a
   * rename from or to a name the store uses for itself moves no store folder. No workspace is
   * created with, or renamed to, a name another one here has.
   *
   * @param parts Everything the sync collaborates with.
   */
  constructor(parts: SpaceSyncParts) {
    this.#parts = parts;
  }

  /**
   * Runs the list sync once. Errors reach the caller.
   */
  public async run(): Promise<void> {
    const { ids, list, base } = this.#parts;
    const known = base.get();
    const here = this.#here();
    if (here.length === 0 && known !== null && known.length > 0) {
      return;
    }
    const taking = here.filter(({ vivaldiId, name }) => !ids.isDetached(vivaldiId, name));
    const plan = SpaceMerge.merge({ local: taking, ...(await this.#stored(known)), newId: () => ids.fresh() });
    plan.links.forEach(({ vivaldiId, syncId }) => ids.link(vivaldiId, syncId));
    plan.forget.forEach(({ vivaldiId, name }) => ids.detach(vivaldiId, name));
    await list.write(plan.list);
    for (const { from, to } of plan.renameStore) {
      await this.#moveStore(from, to);
    }
    await this.#renameHere(plan.renameHere);
    await this.#create(plan);
    base.set(this.#agreed(plan.list));
  }

  async #stored(known: SpaceEntry[] | null): Promise<{ store: SpaceEntry[]; base: SpaceEntry[] | null }> {
    const stored = await this.#parts.list.read();
    if (stored === null && known !== null && known.length > 0) {
      this.#warnRebuilt();
      return { store: [], base: null };
    }
    return { store: stored ?? [], base: known };
  }

  #here(): LocalSpace[] {
    return this.#parts.names.entries.map(({ id, name, icon, iconId }) => ({ vivaldiId: id, syncId: this.#parts.ids.syncIdOf(id), name, icon, iconId }));
  }

  #agreed(list: SpaceEntry[]): SpaceEntry[] {
    const here = this.#here();
    return list.flatMap(({ syncId }) => {
      const space = here.find((candidate) => candidate.syncId === syncId);
      return space === undefined ? [] : [{ syncId, name: space.name, icon: space.icon, iconId: space.iconId }];
    });
  }

  async #renameHere(renames: SpaceRename[]): Promise<void> {
    for (const { from, to } of renames) {
      if (this.#here().some(({ name }) => name === to)) {
        this.#warnTaken(`rename:${from}`, `the workspace "${from}" was renamed "${to}" on another computer but another workspace here has that name: it keeps its name`);
      } else if (await this.#parts.renamer.rename(from, to)) {
        await this.#moveStore(from, to);
      } else {
        this.#warnRename(from, to);
      }
    }
  }

  #creatable(entries: SpaceEntry[]): SpaceEntry[] {
    const taken = new Set(this.#here().map(({ name }) => name));
    return entries.filter(({ name }) => {
      if (taken.has(name)) {
        this.#warnTaken(`create:${name}`, `the workspace "${name}" of another computer is not created: another workspace has that name`);
        return false;
      }
      taken.add(name);
      return true;
    });
  }

  async #create(plan: SpacePlan): Promise<void> {
    const create = this.#creatable(plan.create);
    this.#trackMissing(create);
    const { creator, missing, ids } = this.#parts;
    if (this.#schedule.spent) {
      return;
    }
    for (const [position, { syncId, name }] of create.entries()) {
      const result = await creator.create(name);
      if (result === 'done') {
        this.#schedule.reset();
        const created = [...this.#parts.names.entries].reverse().find((entry) => entry.name === name);
        if (created !== undefined) {
          ids.link(created.id, syncId);
        }
      } else if (result === 'deferred') {
        this.#parts.retry(QUIET_RETRY_MS);
        return;
      } else {
        const delay = this.#schedule.next();
        if (delay === null) {
          missing.announce(create.slice(position).map((entry) => entry.name));
        } else {
          this.#parts.retry(delay);
        }
        return;
      }
    }
  }

  #trackMissing(create: SpaceEntry[]): void {
    const names = create.map(({ name }) => name);
    if (names.length === this.#missing.length && names.every((name) => this.#missing.includes(name))) {
      return;
    }
    this.#schedule.reset();
    this.#missing = names;
  }

  async #moveStore(from: string, to: string): Promise<void> {
    if (!SyncNames.reserved(from) && !SyncNames.reserved(to)) {
      await this.#parts.store.renameSpace(from, to);
      this.#parts.pinnedBase.rename(from, to);
    }
  }

  #warnTaken(key: string, message: string): void {
    if (!this.#warnedTaken.has(key)) {
      this.#warnedTaken.add(key);
      this.#parts.logger.warn(message);
    }
  }

  #warnRebuilt(): void {
    if (!this.#warnedRebuild) {
      this.#warnedRebuild = true;
      this.#parts.logger.warn('the workspace list of the sync store was missing: rebuilt from this computer');
    }
  }

  #warnRename(from: string, to: string): void {
    if (!this.#warnedRename) {
      this.#warnedRename = true;
      this.#parts.logger.warn(`the workspace "${from}" was renamed "${to}" on another computer but could not be renamed here: it keeps its name`);
    }
  }
}
