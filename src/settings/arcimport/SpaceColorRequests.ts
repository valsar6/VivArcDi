import type { WorkspaceNames } from '../../core/workspaces/WorkspaceNames.js';
import { COLOR_ENTRY } from '../../modules/workspacesync/ColorSync.js';
import type { WorkspaceSettings } from '../../modules/workspacesync/WorkspaceSettings.js';
import type { SpaceColor } from '../../shared/look/SpaceColor.js';

/** A workspace and the color its Arc space had. */
export interface WantedColor {
  readonly workspace: string;
  readonly color: SpaceColor;
}

export interface SpaceColorRequestsParts {
  /** Vivaldi's workspaces. */
  readonly names: Pick<WorkspaceNames, 'refresh' | 'idOf'>;
  /** The settings the workspace sync carries, or null when the sync is off. */
  readonly settings: Pick<WorkspaceSettings, 'get' | 'set'> | null;
  /** The colors chosen on this computer, by workspace id. */
  readonly chosen: () => Readonly<Record<string, SpaceColor>>;
}

export interface ColorOutcome {
  readonly colored: number;
  /** Workspaces that could not take their color, because they do not exist or the sync is off. */
  readonly colorsLeftOut: number;
}

export class SpaceColorRequests {
  readonly #parts: SpaceColorRequestsParts;

  /**
   * Gives workspaces a color through the settings of the workspace sync (030), which the windows of
   * Vivaldi follow. The colors kept by a window are only read: it holds them in memory and would
   * overwrite a change made here.
   *
   * @param parts What it collaborates with.
   */
  constructor(parts: SpaceColorRequestsParts) {
    this.#parts = parts;
  }

  /**
   * @param wanted The colors to give. A workspace that has a color keeps it.
   * @returns How many workspaces took a color and how many could not.
   */
  public async give(wanted: readonly WantedColor[]): Promise<ColorOutcome> {
    const { names, chosen } = this.#parts;
    await names.refresh();
    const own = chosen();
    let colored = 0;
    let colorsLeftOut = 0;
    for (const { workspace, color } of wanted) {
      const id = names.idOf(workspace);
      if (id !== null && own[id] !== undefined) {
        continue;
      }
      const given = id === null ? null : await this.#give(workspace, color);
      colored += given === true ? 1 : 0;
      colorsLeftOut += given === null ? 1 : 0;
    }
    return { colored, colorsLeftOut };
  }

  async #give(workspace: string, color: SpaceColor): Promise<boolean | null> {
    const { settings } = this.#parts;
    if (settings === null) {
      return null;
    }
    const stored = await settings.get(workspace, COLOR_ENTRY);
    if (stored !== undefined && stored !== null) {
      return false;
    }
    await settings.set(workspace, COLOR_ENTRY, color);
    return true;
  }
}
