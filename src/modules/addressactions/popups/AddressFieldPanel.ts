import { watchSubtree } from '../../../core/dom/KeptElement.js';
import type { SubtreeWatcher } from '../../../core/dom/KeptElement.js';
import { FrameTask } from '../../../core/support/FrameTask.js';
import type { FrameTiming } from '../../../core/support/FrameTask.js';
import { DEFAULT_GAP, DEFAULT_MARGIN, PopupPlacement } from './PopupPlacement.js';
import type { Placement, Side } from './PopupPlacement.js';
import type { Placer, PlacerFlags } from './PopupWindow.js';

export interface AddressFieldElements {
  field: HTMLElement;
  input: HTMLInputElement;
  toolbar: HTMLElement;
}

export interface AddressFieldResting {
  field: { left: number; top: number; width: number; height: number };
  toolbar: { left: number; top: number; width: number };
  toolbarHeight: number;
}

export interface AddressFieldPanelDependencies {
  document: Document;
  elements: () => AddressFieldElements | null;
  resting: AddressFieldResting;
  side: () => Side;
  navigation?: () => HTMLElement | null;
  timing?: FrameTiming;
  watchAttributes?: SubtreeWatcher;
}

export const MIN_PANEL_WIDTH = 560;

export const PANEL_ROOM_PROPERTY = '--vivarcdi-address-panel-room';

const Z_INDEX = 99999;

const CORRECTION_ROUNDS = 2;

interface Placed {
  placement: Placement;
  width: number;
}

interface Original {
  value: string;
  priority: string;
}

export class AddressFieldPanel implements Placer {
  #dependencies: AddressFieldPanelDependencies;
  #elements: AddressFieldElements;
  #offset: { left: number; top: number };
  #size: { width: number; height: number };
  #originals = new WeakMap<HTMLElement, Map<string, Original>>();
  #frame: FrameTask;
  #unwatch: (() => void) | null;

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
    this.#frame = new FrameTask(() => this.place(), dependencies.timing);
    this.#unwatch = (dependencies.watchAttributes ?? watchSubtree(['style']))(elements.toolbar, () => this.#frame.request());
  }

  public place(): void {
    const placed = this.#placed();
    this.#writeField(placed);
    this.#correct(placed);
    this.#writeInput();
    this.#write(this.#elements.toolbar, 'min-height', `${this.#dependencies.resting.toolbarHeight}px`, true);
    this.#write(this.#elements.toolbar, 'width', `${this.#dependencies.resting.toolbar.width}px`, true);
    this.#write(this.#elements.toolbar, 'min-width', `${this.#dependencies.resting.toolbar.width}px`, true);
    this.#write(this.#elements.toolbar, 'max-width', `${this.#dependencies.resting.toolbar.width}px`, true);
  }

  public release(): void {
    this.#unwatch?.();
    this.#unwatch = null;
    this.#frame.cancel();
    [this.#elements.field, this.#elements.input, this.#elements.toolbar].forEach((element) => this.#restore(element));
    this.#originals = new WeakMap();
  }

  public flags(): PlacerFlags {
    return { flipped: false, tall: false };
  }

  #placed(): Placed {
    const { clientWidth, clientHeight } = this.#dependencies.document.documentElement;
    const toolbar = this.#elements.toolbar.getBoundingClientRect();
    const left = toolbar.left + this.#offset.left;
    const top = this.#restingTop(toolbar);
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

  #restingTop(toolbar: { top: number }): number {
    const top = toolbar.top + this.#offset.top;
    const bottom = this.#navigationBottom();
    return bottom === null ? top : Math.max(top, bottom + DEFAULT_GAP);
  }

  #navigationBottom(): number | null {
    const navigation = this.#dependencies.navigation?.() ?? null;
    if (navigation === null) {
      return null;
    }
    const { bottom } = navigation.getBoundingClientRect();
    return Number.isFinite(bottom) && bottom > 0 ? bottom : null;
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

  #correct({ placement }: Placed): void {
    const field = this.#elements.field;
    for (let round = 0; round < CORRECTION_ROUNDS; round += 1) {
      const rect = field.getBoundingClientRect();
      if (rect.width === 0) {
        return;
      }
      const dx = Math.round(placement.left - rect.left);
      const dy = Math.round(placement.top - rect.top);
      if (dx === 0 && dy === 0) {
        return;
      }
      this.#write(field, 'left', `${AddressFieldPanel.#pixels(field, 'left') + dx}px`);
      this.#write(field, 'top', `${AddressFieldPanel.#pixels(field, 'top') + dy}px`);
    }
  }

  static #pixels(element: HTMLElement, name: string): number {
    const value = Number.parseFloat(element.style.getPropertyValue(name));
    return Number.isFinite(value) ? value : 0;
  }

  #writeInput(): void {
    const input = this.#elements.input;
    this.#write(input, 'width', '100%', true);
    this.#write(input, 'min-width', '0', true);
  }

  #write(element: HTMLElement, name: string, value: string, important = false): void {
    const priority = important ? 'important' : '';
    if (element.style.getPropertyValue(name) === value && element.style.getPropertyPriority(name) === priority) {
      return;
    }
    const originals = this.#originals.get(element) ?? new Map<string, Original>();
    this.#originals.set(element, originals);
    if (!originals.has(name)) {
      originals.set(name, { value: element.style.getPropertyValue(name), priority: element.style.getPropertyPriority(name) });
    }
    element.style.setProperty(name, value, priority);
  }

  #restore(element: HTMLElement): void {
    const originals = this.#originals.get(element);
    if (originals === undefined) {
      return;
    }
    originals.forEach((original, name) => {
      if (original.value === '') {
        element.style.removeProperty(name);
      } else {
        element.style.setProperty(name, original.value, original.priority);
      }
    });
  }
}
