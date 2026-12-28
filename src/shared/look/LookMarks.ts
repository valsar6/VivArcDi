import { Palettes } from './Palettes.js';
import type { Palette } from './Palettes.js';

export const LOOK_ATTRIBUTE = 'data-vivarcdi-look';
export const PALETTE_ATTRIBUTE = 'data-vivarcdi-palette';
export const GRADIENT_ATTRIBUTE = 'data-vivarcdi-gradient';
const GRADIENT_PROPERTY = '--vivarcdi-gradient';
const GRAIN_PROPERTY = '--vivarcdi-grain';
const COLOR_PROPERTIES = ['--vivarcdi-space', '--vivarcdi-pill', '--vivarcdi-ink', GRADIENT_PROPERTY, GRAIN_PROPERTY];
const WATCHED = ['style', 'class', LOOK_ATTRIBUTE, PALETTE_ATTRIBUTE, GRADIENT_ATTRIBUTE];

export class LookMarks {
  #browser: HTMLElement;
  #palette: Palette | null = null;
  #observer: MutationObserver | null = null;

  /**
   * Writes the marks and colors of a palette on Vivaldi's root and keeps them there while Vivaldi
   * redraws it, as it does when Automatically hide UI is turned on or off. Only what differs is written.
   *
   * @param browser Vivaldi's `#browser` element.
   */
  constructor(browser: HTMLElement) {
    this.#browser = browser;
  }

  /**
   * Paints a palette, replacing the one painted before, and starts watching the root.
   *
   * @param palette The palette to show.
   */
  public apply(palette: Palette): void {
    this.#palette = palette;
    this.#paint(palette);
    this.#watch();
  }

  /**
   * Removes every mark and color and stops watching.
   */
  public remove(): void {
    this.#observer?.disconnect();
    this.#observer = null;
    this.#palette = null;
    this.#clear();
  }

  #watch(): void {
    if (this.#observer !== null) {
      return;
    }
    this.#observer = new MutationObserver(() => this.#repaintWhenStripped());
    this.#observer.observe(this.#browser, { attributes: true, attributeFilter: WATCHED });
  }

  #repaintWhenStripped(): void {
    if (this.#palette !== null && !this.#intact(this.#palette)) {
      this.#paint(this.#palette);
    }
  }

  #intact(palette: Palette): boolean {
    const browser = this.#browser;
    return (
      browser.hasAttribute(LOOK_ATTRIBUTE) &&
      browser.getAttribute(PALETTE_ATTRIBUTE) === palette.name &&
      browser.hasAttribute(GRADIENT_ATTRIBUTE) === (palette.gradient !== undefined) &&
      browser.style.getPropertyValue('--vivarcdi-space') === palette.space
    );
  }

  #paint(palette: Palette): void {
    const { name, space, pill, ink, gradient, grain } = palette;
    this.#mark(LOOK_ATTRIBUTE, '');
    this.#mark(PALETTE_ATTRIBUTE, name);
    this.#mark(GRADIENT_ATTRIBUTE, gradient === undefined ? null : '');
    this.#color('--vivarcdi-space', space);
    this.#color('--vivarcdi-pill', pill);
    this.#color('--vivarcdi-ink', ink);
    this.#color(GRADIENT_PROPERTY, gradient === undefined ? null : Palettes.css(gradient));
    this.#color(GRAIN_PROPERTY, grain ?? null);
  }

  #clear(): void {
    [LOOK_ATTRIBUTE, PALETTE_ATTRIBUTE, GRADIENT_ATTRIBUTE].forEach((name) => this.#mark(name, null));
    COLOR_PROPERTIES.forEach((name) => this.#color(name, null));
  }

  #mark(name: string, value: string | null): void {
    if (this.#browser.getAttribute(name) === value) {
      return;
    }
    if (value === null) {
      this.#browser.removeAttribute(name);
    } else {
      this.#browser.setAttribute(name, value);
    }
  }

  #color(name: string, value: string | null): void {
    if (this.#browser.style.getPropertyValue(name) === (value ?? '')) {
      return;
    }
    if (value === null) {
      this.#browser.style.removeProperty(name);
    } else {
      this.#browser.style.setProperty(name, value);
    }
  }
}
