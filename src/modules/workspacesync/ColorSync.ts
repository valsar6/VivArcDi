import type { Logger } from '../../core/support/Logger.js';
import type { WorkspaceNames } from '../../core/workspaces/WorkspaceNames.js';
import { SpaceColors } from '../../shared/look/SpaceColor.js';
import type { SpaceColorEvent, SpaceColorStore } from '../../shared/look/SpaceColorStore.js';
import type { WorkspaceSettings } from './WorkspaceSettings.js';

export interface ColorSyncParts {
  colors: Pick<SpaceColorStore, 'get' | 'set' | 'clear' | 'onChange'>;
  settings: Pick<WorkspaceSettings, 'get' | 'set'>;
  names: Pick<WorkspaceNames, 'entries' | 'nameOf' | 'idOf'>;
  logger: Logger;
}

export const COLOR_ENTRY = 'themeColor';

export class ColorSync {
  #parts: ColorSyncParts;
  #later = new Set<string | null>();
  #queue: Promise<void> = Promise.resolve();
  #stopListening: (() => void) | null = null;
  #warned = false;

  /**
   * Carries the color of each workspace through Vivaldi Sync, in the workspace settings of 030,
   * under `themeColor`, with null for a color that was removed. A value that is not a color, such as
   * one of a newer version, is ignored and never overwritten. A color applied from the store is not
   * written back.
   *
   * @param parts The colors, the settings and the names of the workspaces.
   */
  constructor(parts: ColorSyncParts) {
    this.#parts = parts;
  }

  /**
   * Writes the next changes of the colors to the store.
   */
  public start(): void {
    this.#stopListening = this.#parts.colors.onChange((event) => this.#changed(event));
  }

  /**
   * Stops listening to the colors.
   */
  public stop(): void {
    this.#stopListening?.();
    this.#stopListening = null;
  }

  /**
   * @returns A promise that settles when the colors written so far reached the store; never rejects.
   */
  public settled(): Promise<void> {
    return this.#queue;
  }

  /**
   * Run after a sync pass: tries again the colors that had to wait, then gives each workspace the
   * color the store holds for it. Never throws.
   */
  public async apply(): Promise<void> {
    await this.#queue;
    try {
      for (const workspace of [...this.#later]) {
        await this.#write(workspace);
      }
      for (const workspace of this.#workspaces()) {
        await this.#applyTo(workspace);
      }
    } catch (error) {
      this.#warn(error);
    }
  }

  #workspaces(): Array<string | null> {
    const { names } = this.#parts;
    return [null, ...names.entries.filter(({ id, name }) => names.idOf(name) === id).map(({ id }) => id)];
  }

  #changed({ workspace, fromSync }: SpaceColorEvent): void {
    if (!fromSync) {
      this.#later.add(workspace);
      this.#queue = this.#queue.then(() => this.#write(workspace));
    }
  }

  async #write(workspace: string | null): Promise<void> {
    const { colors, names, settings } = this.#parts;
    const area = names.nameOf(workspace);
    if (workspace !== null && area === null) {
      return;
    }
    const color = colors.get(workspace);
    try {
      if (ColorSync.#replaceable(await settings.get(area, COLOR_ENTRY))) {
        await settings.set(area, COLOR_ENTRY, color ?? null);
      }
      if (colors.get(workspace) === color) {
        this.#later.delete(workspace);
      }
    } catch (error) {
      this.#warn(error);
    }
  }

  async #applyTo(workspace: string | null): Promise<void> {
    const { colors, names, settings } = this.#parts;
    const stored = await settings.get(names.nameOf(workspace), COLOR_ENTRY);
    if (this.#later.has(workspace)) {
      return;
    }
    const current = colors.get(workspace);
    const color = SpaceColors.parse(stored);
    if (color !== null && JSON.stringify(color) !== JSON.stringify(current)) {
      await colors.set(workspace, color, { fromSync: true });
    } else if (stored === null && current !== undefined) {
      await colors.clear(workspace, { fromSync: true });
    }
  }

  static #replaceable(stored: unknown): boolean {
    return stored === undefined || stored === null || SpaceColors.parse(stored) !== null;
  }

  #warn(error: unknown): void {
    if (!this.#warned) {
      this.#warned = true;
      this.#parts.logger.warn('the colors of the workspaces cannot be synced', error);
    }
  }
}
