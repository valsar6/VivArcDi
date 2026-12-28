import { LookMarks } from './LookMarks.js';
import type { Palette } from './Palettes.js';

export class SidebarColors {
  static #instances = new WeakMap<Document, SidebarColors>();

  #marks: LookMarks;
  #base: Palette | null = null;
  #override: Palette | null = null;

  private constructor(browser: HTMLElement) {
    this.#marks = new LookMarks(browser);
  }

  /**
   * The colors of a window, written by this class alone, so that the module that chooses the look
   * and the module that colors a workspace do not write over each other.
   *
   * @param document The browser window document; the same document gives the same colors.
   * @param browser Vivaldi's `#browser` element, used the first time.
   * @returns The colors shared by every module of that window.
   */
  public static of(document: Document, browser: HTMLElement): SidebarColors {
    const existing = SidebarColors.#instances.get(document);
    if (existing !== undefined) {
      return existing;
    }
    const created = new SidebarColors(browser);
    SidebarColors.#instances.set(document, created);
    return created;
  }

  /**
   * @returns The palette of the look, or null while the look is off.
   */
  public get base(): Palette | null {
    return this.#base;
  }

  /**
   * @returns The palette on screen, or null while the look is off.
   */
  public get shown(): Palette | null {
    return this.#base === null ? null : (this.#override ?? this.#base);
  }

  /**
   * @param palette The palette of the look, or null when the look is off: then nothing is painted.
   */
  public setBase(palette: Palette | null): void {
    this.#base = palette;
    this.#paint();
  }

  /**
   * @param palette The palette shown in place of that of the look, or null to show the look again.
   */
  public setOverride(palette: Palette | null): void {
    this.#override = palette;
    this.#paint();
  }

  #paint(): void {
    const { shown } = this;
    if (shown === null) {
      this.#marks.remove();
    } else {
      this.#marks.apply(shown);
    }
  }
}
