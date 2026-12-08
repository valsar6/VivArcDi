import { PopupPlacement } from './PopupPlacement.js';
import type { Side } from './PopupPlacement.js';
import type { Placer, PlacerFlags } from './PopupWindow.js';

const PROPERTY_PREFIX = '--vivarcdi-popup-';
const NAMES = ['top', 'left', 'max-height'] as const;

type Name = (typeof NAMES)[number];

export class SiteControlsPlacer implements Placer {
  #node: HTMLElement;
  #anchor: HTMLElement;
  #document: Document;
  #side: () => Side;
  #flags: PlacerFlags = { flipped: false, tall: false };
  #written: Partial<Record<Name, string>> = {};

  /**
   * Places the site controls panel under its button. The height limit is the one of the window, so that a
   * panel that grows changes size and is placed again.
   *
   * @param node The panel.
   * @param anchor The button the panel hangs from.
   * @param document The document whose size bounds the panel.
   * @param side The side of the sidebar.
   */
  constructor(node: HTMLElement, anchor: HTMLElement, document: Document, side: () => Side) {
    this.#node = node;
    this.#anchor = anchor;
    this.#document = document;
    this.#side = side;
  }

  /**
   * Writes the position and the height limit, each only when it changed.
   */
  public place(): void {
    const { clientWidth, clientHeight } = this.#document.documentElement;
    const { width, height } = this.#node.getBoundingClientRect();
    const placement = PopupPlacement.compute({
      anchor: this.#anchor.getBoundingClientRect(),
      size: { width, height },
      window: { width: clientWidth, height: clientHeight },
      side: this.#side(),
    });
    this.#flags = { flipped: placement.flipped, tall: height > placement.maxHeight };
    this.#write({ top: placement.top, left: placement.left, 'max-height': placement.maxHeight });
  }

  /**
   * @returns How the last placement went.
   */
  public flags(): PlacerFlags {
    return this.#flags;
  }

  /**
   * Removes what was written on the panel.
   */
  public release(): void {
    NAMES.forEach((name) => this.#node.style.removeProperty(`${PROPERTY_PREFIX}${name}`));
    this.#written = {};
  }

  #write(values: Record<Name, number>): void {
    for (const name of NAMES) {
      const value = `${values[name]}px`;
      if (this.#written[name] !== value) {
        this.#node.style.setProperty(`${PROPERTY_PREFIX}${name}`, value);
        this.#written[name] = value;
      }
    }
  }
}
