import type { BookmarkWriter } from '../../core/browser/bookmarks/BookmarkWriter.js';
import type { Logger } from '../../core/support/Logger.js';
import type { ArcOptions, ArcOptionsSource } from './ArcOptions.js';
import { ArcPlan } from './ArcPlan.js';
import type { ArcChoices, ImportPlan } from './ArcPlan.js';
import type { ArcSidebar } from './ArcSidebar.js';
import { BookmarkImporter } from './BookmarkImporter.js';
import { ImportJournal } from './ImportJournal.js';
import type { ColorOutcome, SpaceColorRequests } from './SpaceColorRequests.js';
import type { SpaceOutcome, SpaceRequests } from './SpaceRequests.js';

export interface ImportResult {
  readonly links: number;
  readonly folders: number;
  readonly workspaces: number;
  readonly alreadyThere: number;
  readonly notWebPages: number;
  readonly favoritesBeyondGrid: number;
  readonly foldersTooDeep: number;
  readonly missingWorkspaces: readonly string[];
  readonly colored: number;
  /** Workspaces that could not take the color of their space. */
  readonly colorsLeftOut: number;
  /** False when a write failed and the rest was not imported. */
  readonly complete: boolean;
}

/** What the import is doing: filling the Favorites, a space, or waiting for the workspaces. */
export type ImportStep = { readonly kind: 'favorites' } | { readonly kind: 'space'; readonly name: string } | { readonly kind: 'workspaces' };

/** The import as the section of the settings page sees it. */
export interface ArcImporting {
  run(sidebar: ArcSidebar, choices: ArcChoices, report: (step: ImportStep) => void): Promise<ImportResult>;
  undo(): Promise<number>;
  readonly undoable: boolean;
}

export interface ArcImportParts {
  readonly writer: BookmarkWriter;
  readonly options: Pick<ArcOptionsSource, 'read'>;
  readonly requests: (options: ArcOptions) => Pick<SpaceRequests, 'ask'>;
  readonly colors: (options: ArcOptions) => Pick<SpaceColorRequests, 'give'>;
  readonly pause: () => Promise<void>;
  readonly logger: Logger;
}

const isText = (value: string | null): value is string => value !== null;

const NO_SPACES: SpaceOutcome & ColorOutcome = { created: 0, missing: [], colored: 0, colorsLeftOut: 0 };

export class ArcImport implements ArcImporting {
  readonly #parts: ArcImportParts;
  #journal: ImportJournal;

  /**
   * Runs an import: the bookmarks first, then the workspaces that are missing, then their colors.
   *
   * @param parts What it collaborates with.
   */
  constructor(parts: ArcImportParts) {
    this.#parts = parts;
    this.#journal = new ImportJournal(parts.writer);
  }

  /** @returns Whether the last import added something that can be taken back. */
  public get undoable(): boolean {
    return !this.#journal.empty;
  }

  /**
   * @param sidebar What the file holds.
   * @param choices What the user chose.
   * @param report Called before each step.
   * @returns What was done. A failed write stops the import and gives `complete: false`.
   * @throws {Error} When the options cannot be read; nothing was written.
   */
  public async run(sidebar: ArcSidebar, choices: ArcChoices, report: (step: ImportStep) => void): Promise<ImportResult> {
    const { writer, pause } = this.#parts;
    const options = await this.#parts.options.read();
    const plan = ArcPlan.of(sidebar, choices, options);
    this.#journal = new ImportJournal(writer);
    const importer = new BookmarkImporter({ writer, journal: this.#journal, pause });
    const favorites = await this.#guarded(() => this.#write(plan, importer, report));
    const spaces = favorites === null ? null : await this.#guarded(() => this.#fillSpaces(plan, options, report));
    const { created, missing, colored, colorsLeftOut } = spaces ?? NO_SPACES;
    return {
      ...importer.tally,
      workspaces: created,
      notWebPages: plan.notWebPages,
      favoritesBeyondGrid: Math.max(0, (favorites ?? 0) - options.maxTiles),
      foldersTooDeep: plan.foldersTooDeep,
      missingWorkspaces: missing,
      colored,
      colorsLeftOut,
      complete: spaces !== null,
    };
  }

  /**
   * Takes back what the last import added and the user has not changed since.
   *
   * @returns How many bookmarks and folders were removed.
   */
  public undo(): Promise<number> {
    return this.#journal.undo();
  }

  async #write({ targets }: ImportPlan, importer: BookmarkImporter, report: (step: ImportStep) => void): Promise<number> {
    let favorites = 0;
    for (const target of targets) {
      report(target.workspace === null ? { kind: 'favorites' } : { kind: 'space', name: target.workspace });
      const links = await importer.add(target);
      favorites = target.workspace === null ? links : favorites;
    }
    return favorites;
  }

  async #fillSpaces({ targets }: ImportPlan, options: ArcOptions, report: (step: ImportStep) => void): Promise<SpaceOutcome & ColorOutcome> {
    report({ kind: 'workspaces' });
    const spaces = await this.#parts.requests(options).ask(targets.map(({ workspace }) => workspace).filter(isText));
    const wanted = targets.flatMap(({ workspace, color }) => (workspace === null || color === null ? [] : [{ workspace, color }]));
    return { ...spaces, ...(await this.#parts.colors(options).give(wanted)) };
  }

  async #guarded<T>(work: () => Promise<T>): Promise<T | null> {
    try {
      return await work();
    } catch (error) {
      this.#parts.logger.warn(`the import from Arc stopped: ${error instanceof Error ? error.name : 'unknown error'}`);
      return null;
    }
  }
}
