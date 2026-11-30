import { DEFAULT_MARGIN, PopupPlacement } from './PopupPlacement.js';
import type { Placement, Side } from './PopupPlacement.js';
import type { Placer, PlacerFlags } from './PopupWindow.js';

export interface AddressFieldElements {
  field: HTMLElement;
  input: HTMLInputElement;
  toolbar: HTMLElement;
}

export interface AddressFieldResting {
  field: { left: number; top: number; width: number; height: number };
  toolbar: { left: number; top: number };
  toolbarHeight: number;
}

export interface AddressFieldPanelDependencies {
  document: Document;
  elements: () => AddressFieldElements | null;
  resting: AddressFieldResting;
  side: () => Side;
}

export const MIN_PANEL_WIDTH = 240;

export const PANEL_ROOM_PROPERTY = '--vivarcdi-address-panel-room';

const Z_INDEX = 99999;

interface Placed {
  placement: Placement;
  width: number;
}

export class AddressFieldPanel implements Placer {
  #dependencies: AddressFieldPanelDependencies;
  #elements: AddressFieldElements;
  #offset: { left: number; top: number };
  #size: { width: number; height: number };
  #written = new WeakMap<HTMLElement, Map<string, string>>();

  /**
   * Takes the native address field out of flow and places it over the resting pill.
   *
   * @param dependencies The document, the field, its input and its toolbar, the resting geometry and the side.
   */
  constructor(dependencies: AddressFieldPanelDependencies) {
    const elements = dependencies.elements();
    if (elements === null) {
      throw new Error('the address field, its input or its toolbar is missing');
    }
    const { field, toolbar } = dependencies.resting;
    this.#dependencies = dependencies;
    this.#elements = elements;
    this.#offset = { left: field.left - toolbar.left, top: field.top - toolbar.top };
    this.#size = { width: field.width, height: field.height };
  }

  public place(): void {
    const placed = this.#placed();
    this.#writeField(placed);
    this.#writeInput();
  }

  public release(): void {
    [this.#elements.field, this.#elements.input].forEach((element) => this.#clear(element));
    this.#written = new WeakMap();
  }

  public flags(): PlacerFlags {
    return { flipped: false, tall: false };
  }

  #placed(): Placed {
    const { clientWidth, clientHeight } = this.#dependencies.document.documentElement;
    const toolbar = this.#elements.toolbar.getBoundingClientRect();
    const left = toolbar.left + this.#offset.left;
    const top = toolbar.top + this.#offset.top;
    const width = Math.min(Math.max(this.#size.width, MIN_PANEL_WIDTH), Math.max(0, clientWidth - 2 * DEFAULT_MARGIN));
    const anchor = { left, top, right: left + this.#size.width, bottom: top + this.#size.height };
    const placement = PopupPlacement.compute({
      anchor,
      size: { width, height: this.#size.height },
      window: { width: clientWidth, height: clientHeight },
      side: this.#dependencies.side(),
      align: 'over',
      margin: DEFAULT_MARGIN,
    });
    return { placement, width };
  }

  #writeField({ placement, width }: Placed): void {
    const { clientHeight } = this.#dependencies.document.documentElement;
    const field = this.#elements.field;
    this.#write(field, 'position', 'fixed');
    this.#write(field, 'top', `${placement.top}px`);
    this.#write(field, 'left', `${placement.left}px`);
    this.#write(field, 'width', `${width}px`, true);
    this.#write(field, 'min-width', '0', true);
    this.#write(field, 'max-width', 'none', true);
    this.#write(field, 'overflow', 'visible');
    this.#write(field, 'z-index', `${Z_INDEX}`);
    this.#write(field, PANEL_ROOM_PROPERTY, `${clientHeight - placement.top - DEFAULT_MARGIN}px`);
  }

  #writeInput(): void {
    const input = this.#elements.input;
    this.#write(input, 'width', '100%', true);
    this.#write(input, 'min-width', '0', true);
  }

  #write(element: HTMLElement, name: string, value: string, important = false): void {
    const written = this.#written.get(element) ?? new Map<string, string>();
    this.#written.set(element, written);
    if (written.get(name) === value) {
      return;
    }
    element.style.setProperty(name, value, important ? 'important' : '');
    written.set(name, value);
  }

  #clear(element: HTMLElement): void {
    const written = this.#written.get(element);
    if (written === undefined) {
      return;
    }
    [...written.keys()].forEach((name) => element.style.removeProperty(name));
  }
}
