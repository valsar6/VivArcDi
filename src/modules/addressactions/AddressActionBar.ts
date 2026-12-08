import { KeptElement } from '../../core/dom/KeptElement.js';
import type { SubtreeWatcher } from '../../core/dom/KeptElement.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';
import type { AddressAction } from './AddressAction.js';
import { AddressButton } from './AddressButton.js';

export const GROUP_ATTRIBUTE = 'data-vivarcdi-address-actions';

const drawingOf = ({ id, label, attributes }: AddressAction): string => JSON.stringify([id, label, attributes ?? {}]);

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
  #buttons = new Map<string, AddressButton>();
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
   * Draws another set of actions, keeping the group where it is. The button of an action with the same
   * id, label and attributes is kept, so a popup window anchored to it keeps its anchor.
   *
   * @param actions The actions to draw, in order.
   */
  public replaceActions(actions: readonly AddressAction[]): void {
    const previous = this.#buttons;
    previous.forEach((button) => button.element.remove());
    this.#buttons = new Map(
      actions.map((action) => {
        const drawing = drawingOf(action);
        return [drawing, previous.get(drawing) ?? new AddressButton(this.#document, action)];
      }),
    );
    this.#group.append(...Array.from(this.#buttons.values(), (button) => button.element));
    this.setAddressAvailable(this.#available);
  }

  /**
   * @param actions The actions to compare with the drawn ones.
   * @returns Whether the drawn actions have the same ids, labels and attributes, in the same order.
   */
  public shows(actions: readonly AddressAction[]): boolean {
    return JSON.stringify(actions.map(drawingOf)) === JSON.stringify([...this.#buttons.keys()]);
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
