import type { NoticeBoard } from '../../core/dom/Notices.js';
import type { Timers } from '../../core/support/Timers.js';
import type { FolderCommands } from '../../shared/links/FolderCommands.js';
import type { ElementGestures } from '../../shared/spaces/ElementGestures.js';
import type { WorkspaceCreator } from '../../shared/spaces/WorkspaceCreator.js';
import { BottomMenu } from './BottomMenu.js';
import type { MenuRow } from './BottomMenu.js';
import { PlusButton } from './PlusButton.js';

export const NEW_MENU_LABEL = 'New';
export const NEW_FOLDER_OFF_TEXT = 'Bookmark folders are off';
export const NEW_SPACE_FAILED_TEXT = 'Could not open the new space form';

export interface PlusMenuDependencies {
  readonly document: Document;
  readonly parent: () => Element;
  /** Selector of Vivaldi's `NewTab` button in the tab bar. */
  readonly selector: string;
  readonly gestures: Pick<ElementGestures, 'click'>;
  readonly folders: Pick<FolderCommands, 'listening' | 'requestNewFolder'>;
  readonly creator: Pick<WorkspaceCreator, 'openForm'>;
  readonly notices: Pick<NoticeBoard, 'show'>;
  readonly timers?: Timers;
}

export class PlusMenu {
  #deps: PlusMenuDependencies;
  #menu: BottomMenu;
  #plus: PlusButton;

  /**
   * The "+" menu of Vivaldi's `NewTab` button: New tab, New folder and New space, in that order. It
   * opens above the button, aligned with its end edge, and lets a plain activation of the button
   * open it while Vivaldi keeps its own button.
   *
   * @param dependencies Everything it collaborates with.
   */
  constructor(dependencies: PlusMenuDependencies) {
    this.#deps = dependencies;
    this.#menu = new BottomMenu({
      document: dependencies.document,
      parent: dependencies.parent,
      kind: 'new',
      label: NEW_MENU_LABEL,
      align: 'end',
      ...(dependencies.timers === undefined ? {} : { timers: dependencies.timers }),
    });
    this.#plus = new PlusButton({
      document: dependencies.document,
      selector: dependencies.selector,
      activate: (button): void => this.toggle(button),
      gestures: dependencies.gestures,
    });
  }

  /**
   * Starts taking the activation of Vivaldi's button.
   */
  public start(): void {
    this.#plus.start();
  }

  /**
   * Stops taking the activation and closes the menu.
   */
  public stop(): void {
    this.#plus.stop();
    this.#menu.close();
  }

  /**
   * Opens the menu above the button, or closes it when it is already open.
   *
   * @param anchor Vivaldi's `NewTab` button.
   */
  public toggle(anchor: HTMLElement): void {
    if (this.#menu.isOpen) {
      this.#menu.close(true);
      return;
    }
    anchor.setAttribute('aria-haspopup', 'menu');
    this.#menu.open(anchor, this.#rows());
  }

  #rows(): MenuRow[] {
    const folder = this.#deps.folders;
    return [
      { kind: 'command', id: 'new-tab', label: 'New tab', run: (): void => void this.#plus.passThrough() },
      {
        kind: 'command',
        id: 'new-folder',
        label: 'New folder',
        run: (): void => folder.requestNewFolder(),
        ...(folder.listening ? {} : { disabledReason: NEW_FOLDER_OFF_TEXT }),
      },
      { kind: 'command', id: 'new-space', label: 'New space', run: (): void => void this.#openForm() },
    ];
  }

  async #openForm(): Promise<void> {
    const result = await this.#deps.creator.openForm();
    if (result !== 'done') {
      this.#deps.notices.show(NEW_SPACE_FAILED_TEXT, 'error');
    }
  }
}
