import { nativeClick } from '../NativeClick.js';
import { ExtensionPopupTransform } from './ExtensionPopupTransform.js';
import type { Size } from './PopupPlacement.js';
import { PopupWindow } from './PopupWindow.js';
import type { Placer, PopupKind, PopupWindowDependencies } from './PopupWindow.js';

export const NO_POPUP_NOTICE = 'This extension has no popup';

export interface ExtensionSettingsParts {
  /** Finds the native toolbar button of the chosen extension. */
  button: () => HTMLElement | null;
  /** Finds the native extension popup, once Vivaldi shows it. */
  popup: () => HTMLElement | null;
  /** Finds the tab strip, the target of the press that makes Vivaldi close its popup. */
  tabStrip: () => HTMLElement | null;
}

class ExtensionPopupPlacer implements Placer {
  #transform: ExtensionPopupTransform;

  constructor(node: HTMLElement, anchor: HTMLElement, document: Document, dependencies: PopupWindowDependencies) {
    this.#transform = new ExtensionPopupTransform({
      node,
      anchor: (): DOMRect => anchor.getBoundingClientRect(),
      window: (): Size => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight }),
      side: dependencies.side(),
    });
  }

  public place(): void {
    this.#transform.place();
  }

  public release(): void {
    this.#transform.release();
  }
}

export class ExtensionSettingsPopupWindow extends PopupWindow {
  #parts: ExtensionSettingsParts;

  /**
   * The popup of an extension, left where Vivaldi puts it and moved under the shortcut that opened it.
   *
   * @param dependencies What every popup window needs.
   * @param parts How to find the native button, the native popup and the tab strip.
   */
  constructor(dependencies: PopupWindowDependencies, parts: ExtensionSettingsParts) {
    super(dependencies);
    this.#parts = parts;
  }

  protected override get kind(): PopupKind {
    return 'extension';
  }

  protected override readonly missingNotice: string = NO_POPUP_NOTICE;

  protected override reveal(): void {
    this.#press(this.#parts.button(), 'the extension toolbar button is gone: the popup cannot open');
  }

  protected override find(): HTMLElement | null {
    return this.#parts.popup();
  }

  protected override createPlacer(node: HTMLElement, anchor: HTMLElement): Placer {
    return new ExtensionPopupPlacer(node, anchor, this.dependencies.document, this.dependencies);
  }

  protected override dismiss(): void {
    this.#press(this.#parts.tabStrip(), 'the tab strip is gone: the extension popup cannot be asked to close');
  }

  #press(target: HTMLElement | null, missing: string): void {
    if (target === null) {
      throw new Error(missing);
    }
    nativeClick(target);
  }
}
