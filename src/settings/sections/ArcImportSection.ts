import type { ArcImporting, ImportResult, ImportStep } from '../arcimport/ArcImport.js';
import { ARC_FILE_NAME, ArcFilePlace } from '../arcimport/ArcFilePlace.js';
import { ArcPlan } from '../arcimport/ArcPlan.js';
import type { ArcSidebar } from '../arcimport/ArcSidebar.js';
import { ArcFormatError, ArcSidebarReader } from '../arcimport/ArcSidebarReader.js';
import { ImportReport } from '../arcimport/ImportReport.js';
import type { SettingsSection } from '../SettingsSection.js';
import type { SettingsServices } from '../SettingsServices.js';
import { SettingsCard } from '../widgets/SettingsCard.js';
import { SwitchRow } from '../widgets/SwitchRow.js';

export const DROP_AREA_ATTRIBUTE = 'data-vivarcdi-drop-area';
export const WRONG_FILE_TEXT = `This is not a sidebar file of Arc. Choose the file named ${ARC_FILE_NAME}. Nothing was imported.`;
export const UNREADABLE_TEXT = 'The file could not be read. Nothing was imported.';
export const NOT_STARTED_TEXT = 'The import could not start. Nothing was imported.';
export const UNDO_FAILED_TEXT = 'Vivaldi refused to remove a bookmark: part of the import is still there.';
export const PRIVATE_TEXT = 'Open VivArcDi Settings in a normal window to import from Arc.';
export const MISSING_TEXT = 'The import is not available: this page cannot write bookmarks.';

type TextFile = Pick<File, 'text'>;

export class ArcImportSection implements SettingsSection {
  public readonly id = 'import-from-arc';
  public readonly title = 'Import from Arc';
  public readonly description = 'Bring the Favorites, spaces, folders and pinned links of Arc into Vivaldi. The file is read on this computer and nothing you already have is changed.';
  public readonly tab = 'import';

  readonly #importing: ArcImporting | null;
  readonly #platform: string;

  /**
   * Reads a sidebar file of Arc, shows what is in it and imports what the user chooses.
   *
   * @param importing The import, or null when the page cannot write bookmarks.
   * @param platform `navigator.platform`, to say where the file is.
   */
  constructor(importing: ArcImporting | null, platform: string) {
    this.#importing = importing;
    this.#platform = platform;
  }

  /**
   * @param host Empty element below the title and description.
   * @param services What the section may use.
   */
  public render(host: HTMLElement, services: SettingsServices): void {
    if (services.priv || this.#importing === null) {
      host.append(this.#element(host, 'p', services.priv ? PRIVATE_TEXT : MISSING_TEXT));
      return;
    }
    this.#start(host, this.#importing);
  }

  #start(host: HTMLElement, importing: ArcImporting, above: readonly HTMLElement[] = []): void {
    const input = this.#element(host, 'input') as HTMLInputElement;
    input.setAttribute('type', 'file');
    input.setAttribute('accept', '.json');
    input.setAttribute('hidden', '');
    const read = (file: TextFile | null | undefined): void => void (file && this.#read(host, importing, file));
    input.addEventListener('change', () => read(input.files?.[0]));
    const area = this.#element(host, 'div', `Drop ${ARC_FILE_NAME} here`);
    area.setAttribute(DROP_AREA_ATTRIBUTE, '');
    area.addEventListener('dragover', (event) => event.preventDefault());
    area.addEventListener('drop', (event) => {
      event.preventDefault();
      read(event.dataTransfer?.files[0]);
    });
    host.replaceChildren(...above, this.#element(host, 'p', ArcFilePlace.text(this.#platform)), area, this.#button(host, 'Choose file…', () => input.click()), input);
  }

  async #read(host: HTMLElement, importing: ArcImporting, file: TextFile): Promise<void> {
    try {
      this.#preview(host, importing, ArcSidebarReader.read(await file.text()));
    } catch (error) {
      this.#start(host, importing, [this.#alert(host, error instanceof ArcFormatError ? WRONG_FILE_TEXT : UNREADABLE_TEXT)]);
    }
  }

  #preview(host: HTMLElement, importing: ArcImporting, sidebar: ArcSidebar): void {
    const preview = ArcPlan.preview(sidebar);
    const chosen = { favorites: preview.favorites > 0, spaces: new Set(sidebar.spaces.keys()), openTabs: false };
    const row = (label: string, explanation: string, checked: boolean, onChange: (checked: boolean) => void): HTMLElement =>
      SwitchRow.render(this.#element(host, 'div'), { label, explanation, checked, onChange }).parentElement as HTMLElement;
    const favorites = preview.favorites === 0 ? [] : [row('Favorites', ImportReport.count(preview.favorites, 'link'), true, (checked) => (chosen.favorites = checked))];
    const spaces = preview.spaces.map((space, index) =>
      row(space.name, ImportReport.space(space), true, (checked) => void (checked ? chosen.spaces.add(index) : chosen.spaces.delete(index))),
    );
    const openTabs = row('Also import open tabs', 'The tabs below the line in Arc, in a folder of their own in each space.', false, (checked) => (chosen.openTabs = checked));
    host.replaceChildren();
    SettingsCard.render(host, [...favorites, ...spaces]);
    SettingsCard.render(host, [openTabs]);
    host.append(
      this.#button(host, 'Import', () => void this.#run(host, importing, () => importing.run(sidebar, chosen, (step) => this.#progress(host, step)))),
      this.#button(host, 'Cancel', () => this.#start(host, importing)),
    );
  }

  async #run(host: HTMLElement, importing: ArcImporting, work: () => Promise<ImportResult>): Promise<void> {
    host.replaceChildren(this.#status(host, 'Importing…'));
    try {
      const lines = ImportReport.lines(await work()).map((line) => this.#status(host, line));
      this.#start(host, importing, [...lines, ...this.#undoButton(host, importing)]);
    } catch {
      this.#start(host, importing, [this.#alert(host, NOT_STARTED_TEXT)]);
    }
  }

  async #undo(host: HTMLElement, importing: ArcImporting): Promise<void> {
    host.replaceChildren(this.#status(host, 'Removing what was imported…'));
    const line = await importing.undo().then(
      (removed) => this.#status(host, ImportReport.undone(removed)),
      () => this.#alert(host, UNDO_FAILED_TEXT),
    );
    this.#start(host, importing, [line, ...this.#undoButton(host, importing)]);
  }

  #undoButton(host: HTMLElement, importing: ArcImporting): readonly HTMLElement[] {
    return importing.undoable ? [this.#button(host, 'Undo', () => void this.#undo(host, importing))] : [];
  }

  #progress(host: HTMLElement, step: ImportStep): void {
    host.replaceChildren(this.#status(host, ImportReport.step(step)));
  }

  #status(host: HTMLElement, text: string): HTMLElement {
    return this.#marked(host, text, 'status');
  }

  #alert(host: HTMLElement, text: string): HTMLElement {
    return this.#marked(host, text, 'alert');
  }

  #marked(host: HTMLElement, text: string, role: string): HTMLElement {
    const line = this.#element(host, 'p', text);
    line.setAttribute('role', role);
    return line;
  }

  #button(host: HTMLElement, text: string, press: () => void): HTMLElement {
    const button = this.#element(host, 'button', text);
    button.setAttribute('type', 'button');
    button.addEventListener('click', press);
    return button;
  }

  #element(host: HTMLElement, tag: string, text = ''): HTMLElement {
    const element = host.ownerDocument.createElement(tag);
    element.textContent = text;
    return element;
  }
}
