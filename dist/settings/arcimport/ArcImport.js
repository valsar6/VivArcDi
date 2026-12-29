import { ArcPlan } from "./ArcPlan.js";
import { BookmarkImporter } from "./BookmarkImporter.js";
import { ImportJournal } from "./ImportJournal.js";
const isText = (value) => value !== null;
const NO_SPACES = { created: 0, missing: [], colored: 0, colorsLeftOut: 0 };
class ArcImport {
  #parts;
  #journal;
  /**
   * Runs an import: the bookmarks first, then the workspaces that are missing, then their colors.
   *
   * @param parts What it collaborates with.
   */
  constructor(parts) {
    this.#parts = parts;
    this.#journal = new ImportJournal(parts.writer);
  }
  /** @returns Whether the last import added something that can be taken back. */
  get undoable() {
    return !this.#journal.empty;
  }
  /**
   * @param sidebar What the file holds.
   * @param choices What the user chose.
   * @param report Called before each step.
   * @returns What was done. A failed write stops the import and gives `complete: false`.
   * @throws {Error} When the options cannot be read; nothing was written.
   */
  async run(sidebar, choices, report) {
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
      complete: spaces !== null
    };
  }
  /**
   * Takes back what the last import added and the user has not changed since.
   *
   * @returns How many bookmarks and folders were removed.
   */
  undo() {
    return this.#journal.undo();
  }
  async #write({ targets }, importer, report) {
    let favorites = 0;
    for (const target of targets) {
      report(target.workspace === null ? { kind: "favorites" } : { kind: "space", name: target.workspace });
      const links = await importer.add(target);
      favorites = target.workspace === null ? links : favorites;
    }
    return favorites;
  }
  async #fillSpaces({ targets }, options, report) {
    report({ kind: "workspaces" });
    const spaces = await this.#parts.requests(options).ask(targets.map(({ workspace }) => workspace).filter(isText));
    const wanted = targets.flatMap(({ workspace, color }) => workspace === null || color === null ? [] : [{ workspace, color }]);
    return { ...spaces, ...await this.#parts.colors(options).give(wanted) };
  }
  async #guarded(work) {
    try {
      return await work();
    } catch (error) {
      this.#parts.logger.warn(`the import from Arc stopped: ${error instanceof Error ? error.name : "unknown error"}`);
      return null;
    }
  }
}
export {
  ArcImport
};
