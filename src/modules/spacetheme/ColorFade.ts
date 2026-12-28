import { Palettes } from '../../shared/look/Palettes.js';
import type { Palette } from '../../shared/look/Palettes.js';
import { BOTTOM_FOOTER } from '../../shared/tabs/TabBarMarks.js';

export const FADE_ATTRIBUTE = 'data-vivarcdi-fade';
export const FADE_MS = 200;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';
const FIXED_ENDS = `[data-vivarcdi-fixed-top], [data-vivarcdi-fixed-bottom], [data-vivarcdi-anchor="top"], ${BOTTOM_FOOTER}`;

export class ColorFade {
  #document: Document;
  #browser: HTMLElement;
  #layers: HTMLElement[] = [];

  /**
   * Softens the change from the colors of one workspace to those of another. The new colors are
   * already there: a layer with the old ones, under the content of the window, goes away over them,
   * so the window is styled once and not at every frame. The fixed ends of the tab bar paint the
   * colors of the window over the tabs that scroll, so each has a layer of its own.
   *
   * @param document The browser window document.
   * @param browser Vivaldi's `#browser` element.
   */
  constructor(document: Document, browser: HTMLElement) {
    this.#document = document;
    this.#browser = browser;
  }

  /**
   * Fades out the old colors; does nothing when the system reduces motion, or when one of the two
   * palettes is flat: a flat palette leaves the frame of the window to the theme of Vivaldi, whose
   * colors a layer cannot paint.
   *
   * @param old The palette shown before the change.
   * @param shown The palette on screen now.
   */
  public from(old: Palette, shown: Palette): void {
    this.stop();
    const { gradient, grain = 'none', space } = old;
    if (gradient === undefined || shown.gradient === undefined || this.#still) {
      return;
    }
    const colors: Array<[string, string]> = [['--vivarcdi-space', space], ['--vivarcdi-gradient', Palettes.css(gradient)], ['--vivarcdi-grain', grain]];
    const painted = [this.#browser, ...this.#browser.querySelectorAll<HTMLElement>(FIXED_ENDS)];
    this.#layers = painted.map((element) => this.#cover(element, colors));
  }

  /**
   * Removes the layers of a fade that is still running.
   */
  public stop(): void {
    this.#layers.forEach((layer) => layer.remove());
    this.#layers = [];
  }

  get #still(): boolean {
    return this.#document.defaultView?.matchMedia(REDUCED_MOTION).matches !== false || typeof this.#browser.animate !== 'function';
  }

  #cover(element: HTMLElement, colors: Array<[string, string]>): HTMLElement {
    const layer = this.#document.createElement('div');
    layer.setAttribute(FADE_ATTRIBUTE, '');
    layer.setAttribute('aria-hidden', 'true');
    colors.forEach(([name, value]) => layer.style.setProperty(name, value));
    element.append(layer);
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' }).addEventListener('finish', () => layer.remove());
    return layer;
  }
}
