import type { Timers } from '../../core/support/Timers.js';
import { BottomMenu } from './BottomMenu.js';
import type { MenuRow } from './BottomMenu.js';
import { LIBRARY_LABEL } from './LibraryButton.js';
import type { LibraryEntries, LibraryEntry } from '../../shared/library/LibraryEntries.js';
import type { PanelItems } from './PanelItems.js';

export interface LibraryMenuDependencies {
  readonly document: Document;
  readonly parent: () => Element;
  readonly entries: LibraryEntries;
  readonly panels: PanelItems;
  readonly timers?: Timers;
}

const ORDER: ReadonlyArray<LibraryEntry['id']> = ['archive', 'settings'];

export class LibraryMenu {
  #deps: LibraryMenuDependencies;
  #menu: BottomMenu;
  #unfollow: () => void;

  /**
   * The Library menu: the items that the modules offer, the panels of the panel bar between them,
   * and the marks of the panels that are open.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies: LibraryMenuDependencies) {
    this.#deps = dependencies;
    this.#menu = new BottomMenu({
      document: dependencies.document,
      parent: dependencies.parent,
      kind: 'library',
      label: LIBRARY_LABEL,
      align: 'start',
      owns: (target): boolean => dependencies.entries.owns(target),
      onClose: (): void => this.#release(),
      ...(dependencies.timers === undefined ? {} : { timers: dependencies.timers }),
    });
    this.#unfollow = dependencies.entries.onHosted(() => this.#menu.close());
  }

  /**
   * @returns Whether the menu is on screen.
   */
  public get isOpen(): boolean {
    return this.#menu.isOpen;
  }

  /**
   * Opens the menu above the button, or closes it when it is already open.
   *
   * @param anchor The Library button.
   */
  public toggle(anchor: HTMLElement): void {
    if (this.#menu.isOpen) {
      this.#menu.close(true);
      return;
    }
    this.#menu.open(anchor, this.#rows());
  }

  /**
   * Closes the menu and stops following the entries.
   */
  public stop(): void {
    this.#unfollow();
    this.#menu.close();
  }

  #rows(): MenuRow[] {
    const close = (): void => this.#menu.close(true);
    return [...this.#row('archive', close), ...this.#deps.panels.rows(), ...this.#row('settings', close)];
  }

  #row(id: LibraryEntry['id'], close: () => void): MenuRow[] {
    const entry = this.#deps.entries.get(id);
    return entry === undefined ? [] : [{ kind: 'entry', element: entry.render(close) }];
  }

  #release(): void {
    ORDER.forEach((id) => this.#deps.entries.get(id)?.release?.());
  }
}
