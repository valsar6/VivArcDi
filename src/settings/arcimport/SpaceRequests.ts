import type { WorkspaceNames } from '../../core/workspaces/WorkspaceNames.js';
import type { SpaceEntry } from '../../modules/workspacesync/SpaceEntry.js';
import type { SpaceList } from '../../modules/workspacesync/SpaceList.js';

export const POLL_MS = 1_000;
export const IDLE_LIMIT_MS = 30_000;

export interface SpaceRequestsParts {
  /** Vivaldi's workspaces. */
  readonly names: Pick<WorkspaceNames, 'refresh' | 'names'>;
  /** The list of the workspace sync, or null when the sync is off. */
  readonly list: Pick<SpaceList, 'read' | 'append'> | null;
  /** Moves the focus from the page to the window, where the sync waits for a quiet moment. */
  readonly releaseFocus: () => Promise<void>;
  readonly wait: (milliseconds: number) => Promise<void>;
  readonly newId: () => string;
}

export interface SpaceOutcome {
  readonly created: number;
  /** Names that Vivaldi does not list yet. */
  readonly missing: readonly string[];
}

export class SpaceRequests {
  readonly #parts: SpaceRequestsParts;

  /**
   * Gets the missing workspaces made by the workspace sync (030), which creates every workspace its
   * list names and this computer lacks. A list that does not exist is never started here: one with
   * only the new names would read as if the others had been deleted on another computer.
   *
   * @param parts What it collaborates with.
   */
  constructor(parts: SpaceRequestsParts) {
    this.#parts = parts;
  }

  /**
   * Asks for the workspaces that are missing and waits until Vivaldi lists them, or until none has
   * arrived for 30 seconds. What did not arrive stays asked for.
   *
   * @param wanted The names of the workspaces.
   * @returns How many were made and which are missing.
   */
  public async ask(wanted: readonly string[]): Promise<SpaceOutcome> {
    const absent = await this.#absent(wanted);
    const listed = absent.length === 0 ? null : ((await this.#parts.list?.read()) ?? null);
    if (listed === null) {
      return { created: 0, missing: absent };
    }
    const entries = absent.filter((name) => !listed.some((entry) => entry.name === name)).map((name): SpaceEntry => ({ syncId: this.#parts.newId(), name, icon: null, iconId: null }));
    await this.#append(entries);
    await this.#parts.releaseFocus();
    const missing = await this.#arrivals(absent, entries);
    return { created: absent.length - missing.length, missing };
  }

  async #arrivals(absent: readonly string[], entries: readonly SpaceEntry[]): Promise<readonly string[]> {
    let missing = absent;
    let repaired = false;
    for (let idle = 0; missing.length > 0 && idle < IDLE_LIMIT_MS; idle += POLL_MS) {
      await this.#parts.wait(POLL_MS);
      const now = await this.#absent(missing);
      idle = now.length < missing.length ? 0 : idle;
      missing = now;
      repaired = repaired || (await this.#repair(entries.filter(({ name }) => now.includes(name))));
    }
    return missing;
  }

  async #repair(entries: readonly SpaceEntry[]): Promise<boolean> {
    const listed = await this.#parts.list?.read();
    const dropped = entries.filter(({ syncId }) => listed?.some((entry) => entry.syncId === syncId) === false);
    await this.#append(dropped);
    return dropped.length > 0;
  }

  async #append(entries: readonly SpaceEntry[]): Promise<void> {
    for (const entry of entries) {
      await this.#parts.list?.append(entry);
    }
  }

  async #absent(names: readonly string[]): Promise<readonly string[]> {
    await this.#parts.names.refresh();
    return names.filter((name) => !this.#parts.names.names.includes(name));
  }
}
