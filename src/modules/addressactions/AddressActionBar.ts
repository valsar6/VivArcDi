import { KeptElement } from '../../core/dom/KeptElement.js';
import type { SubtreeWatcher } from '../../core/dom/KeptElement.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';
import type { AddressAction } from './AddressAction.js';
import { AddressButton } from './AddressButton.js';

export const GROUP_ATTRIBUTE = 'data-vivarcdi-address-actions';

const drawingOf = (actions: readonly AddressAction[]): string =>
  JSON.stringify(actions.map(({ id, attributes }) => [id, attributes ?? {}]));

export interface AddressActionBarDependencies {
  document: Document;
  parent: () => Element | null;
  root: Node;
  actions: readonly AddressAction[];
  timing?: FrameTiming;
  watch?: SubtreeWatcher;
}

export class AddressActionBar {
  #document: Document;
  #group: HTMLElement;
  #buttons: AddressButton[] = [];
  #actions: readonly AddressAction[] = [];
  #kept: KeptElement;
  #available = true;

  /**
   * The group of buttons in the address field. One kept element holds all the buttons, so Vivaldi
   * rebuilding the field puts back one group, once per frame.
   *
   * @param dependencies Where the group goes, what to watch and the buttons to draw.
   */
  constructor({ document, parent, root, actions, timing, watch }: AddressActionBarDependencies) {
    this.#document = document;
    this.#group = document.createElement('span');
    this.#group.setAttribute(GROUP_ATTRIBUTE, '');
    this.replaceActions(actions);
    this.#kept = new KeptElement(this.#group, {
      parent,
      root,
      ...(timing === undefined ? {} : { timing }),
      ...(watch === undefined ? {} : { watch }),
    });
  }

  /**
   * Draws the buttons again for another set of actions, keeping the group where it is.
   *
   * @param actions The actions to draw, in order.
   */
  public replaceActions(actions: readonly AddressAction[]): void {
    this.#buttons.forEach((button) => button.element.remove());
    this.#actions = actions;
    this.#buttons = actions.map((action) => new AddressButton(this.#document, action));
    this.#group.append(...this.#buttons.map((button) => button.element));
    this.setAddressAvailable(this.#available);
  }

  /**
   * @param actions The actions to compare with the drawn ones.
   * @returns Whether the drawn actions have the same ids and attributes, in the same order.
   */
  public shows(actions: readonly AddressAction[]): boolean {
    return drawingOf(actions) === drawingOf(this.#actions);
  }

  /**
   * Draws the group and keeps it in the field.
   */
  public start(): void {
    this.#kept.start();
  }

  /**
   * Turns off the buttons that need an address while the active tab has none.
   *
   * @param available True when the active tab has an address.
   */
  public setAddressAvailable(available: boolean): void {
    this.#available = available;
    this.#buttons.forEach((button) => button.setAddressAvailable(available));
  }

  /**
   * Removes the group.
   */
  public stop(): void {
    this.#kept.stop();
  }
}
