import { systemTimers } from '../../../core/support/Timers.js';
import type { Timers } from '../../../core/support/Timers.js';
import { AddressEditInfoButton } from './AddressEditInfoButton.js';
import { AddressEditRevert } from './AddressEditRevert.js';
import { AddressEditSearchIcon } from './AddressEditSearchIcon.js';
import { AddressFieldPanel } from './AddressFieldPanel.js';
import type { AddressFieldElements, AddressFieldResting } from './AddressFieldPanel.js';
import { PopupWindow } from './PopupWindow.js';
import type { Placer, PopupKind, PopupWindowDependencies } from './PopupWindow.js';

export interface AddressEditParts {
  field: () => HTMLElement | null;
  input: () => HTMLInputElement | null;
  toolbar: (field: HTMLElement) => HTMLElement | null;
  page: () => HTMLElement | null;
  site: Pick<PopupWindow, 'open'> | null;
  dropdown: string;
  navigation?: () => HTMLElement | null;
}

const MISSING_INPUT = 'the address field has no input to edit';

const MISSING_RESTING = 'the address panel has no resting geometry';

export class AddressEditPopupWindow extends PopupWindow {
  #parts: AddressEditParts;
  #input: HTMLInputElement | null = null;
  #field: HTMLElement | null = null;
  #resting: AddressFieldResting | null = null;
  #info: AddressEditInfoButton | null = null;
  #search: AddressEditSearchIcon | null = null;
  #revert: AddressEditRevert | null = null;
  #escape: unknown = null;
  #handedOver = false;

  /**
   * The native address field taken out of flow as the edit panel, over the resting pill.
   *
   * @param dependencies What every popup window needs.
   * @param parts How to find the field, its input, its toolbar, the page, the site window and the dropdown.
   */
  constructor(dependencies: PopupWindowDependencies, parts: AddressEditParts) {
    super(dependencies);
    this.#parts = parts;
  }

  protected override get kind(): PopupKind {
    return 'address';
  }

  protected override get closeControl(): boolean {
    return false;
  }

  protected override reveal(anchor: HTMLElement): void {
    const input = this.#parts.input();
    if (input === null) {
      throw new Error(MISSING_INPUT);
    }
    this.#input = input;
    this.#field = anchor;
    this.#resting = this.#restingOf(anchor);
    input.focus({ preventScroll: true });
    input.select();
    this.#search = new AddressEditSearchIcon(this.dependencies.document, anchor);
    this.#search.start();
    this.#revert = new AddressEditRevert(this.dependencies.document, input);
    this.#revert.start();
    this.#addInfo(anchor);
    this.dependencies.document.addEventListener('keydown', this.#onKeydown, true);
    this.dependencies.document.addEventListener('keyup', this.#onKeyup, true);
    anchor.addEventListener('click', this.#onClick);
  }

  protected override find(): HTMLElement | null {
    const field = this.#parts.field();
    return field !== null && field.isConnected ? field : null;
  }

  protected override createPlacer(node: HTMLElement): Placer {
    const resting = this.#resting;
    if (resting === null) {
      throw new Error(MISSING_RESTING);
    }
    const { document, side, timing, watchAttributes } = this.dependencies;
    const elements = (): AddressFieldElements | null => {
      const input = this.#parts.input();
      const toolbar = this.#parts.toolbar(node);
      return input === null || toolbar === null ? null : { field: node, input, toolbar };
    };
    return new AddressFieldPanel({
      document,
      elements,
      resting,
      side,
      ...(this.#parts.navigation === undefined ? {} : { navigation: this.#parts.navigation }),
      ...(timing === undefined ? {} : { timing }),
      ...(watchAttributes === undefined ? {} : { watchAttributes }),
    });
  }

  protected override dismiss(): void {
    const input = this.#input;
    if (input !== null && this.dependencies.document.activeElement === input) {
      input.blur();
    }
    if (this.#handedOver) {
      return;
    }
    if (this.#field !== null && this.#field.querySelector(this.#parts.dropdown) !== null) {
      this.dependencies.document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    }
    this.#revert?.run();
  }

  protected override releaseContent(): void {
    this.dependencies.document.removeEventListener('keydown', this.#onKeydown, true);
    this.dependencies.document.removeEventListener('keyup', this.#onKeyup, true);
    this.#field?.removeEventListener('click', this.#onClick);
    this.#cancelEscape();
    this.#handedOver = false;
    this.#revert?.stop();
    this.#revert = null;
    this.#search?.stop();
    this.#search = null;
    this.#info?.stop();
    this.#info = null;
    this.#field = null;
    this.#input = null;
    this.#resting = null;
  }

  #restingOf(anchor: HTMLElement): AddressFieldResting {
    const field = anchor.getBoundingClientRect();
    const toolbar = this.#parts.toolbar(anchor)?.getBoundingClientRect() ?? null;
    return {
      field: { left: field.left, top: field.top, width: field.width, height: field.height },
      toolbar: toolbar === null
        ? { left: field.left, top: field.top, width: field.width }
        : { left: toolbar.left, top: toolbar.top, width: toolbar.width },
      toolbarHeight: toolbar?.height ?? 0,
    };
  }

  #addInfo(anchor: HTMLElement): void {
    if (this.#parts.site === null) {
      return;
    }
    this.#info = new AddressEditInfoButton(this.dependencies.document, anchor, () => this.#openSite(anchor));
    this.#info.start();
  }

  #openSite(anchor: HTMLElement): void {
    if (this.#revert?.before(() => this.#parts.site?.open(anchor)) === true) {
      this.close();
    }
  }

  readonly #onKeydown = (event: Event): void => {
    const { key } = event as KeyboardEvent;
    if (key === 'Escape') {
      this.#closeAfterVivaldi();
      return;
    }
    if (key === 'Tab') {
      this.close();
    }
  };

  readonly #onKeyup = (event: Event): void => {
    if ((event as KeyboardEvent).key === 'Enter') {
      queueMicrotask(() => this.#handOver());
    }
  };

  readonly #onClick = (event: Event): void => {
    const target = event.target as Element | null;
    if (target !== null && typeof target.closest === 'function' && target.closest(this.#parts.dropdown) !== null) {
      this.#handOver();
    }
  };

  #handOver(): void {
    this.#handedOver = this.isOpen();
    this.close();
  }

  #closeAfterVivaldi(): void {
    this.#cancelEscape();
    this.#escape = this.#timers.set(() => {
      this.#escape = null;
      this.close();
      this.#parts.page()?.focus();
    }, 0);
  }

  #cancelEscape(): void {
    if (this.#escape !== null) {
      this.#timers.clear(this.#escape);
      this.#escape = null;
    }
  }

  get #timers(): Timers {
    return this.dependencies.timers ?? systemTimers;
  }
}
