import { Palettes } from '../../shared/look/Palettes.js';
import type { Palette } from '../../shared/look/Palettes.js';

export const FADE_ATTRIBUTE = 'data-vivarcdi-fade';
export const FADE_MS = 200;

const REDUCED_MOTION = '(prefers-reduced-motion: reduce)';

export class ColorFade {
  #document: Document;
  #browser: HTMLElement;
  #layer: HTMLElement | null = null;

  /**
   * Softens the change from the colors of one workspace to those of another. The new colors are
   * already there: a layer with the old ones, under the content of the window, goes away over them,
   * so the window is styled once and not at every frame.
   *
   * @param document The browser window document.
   * @param browser Vivaldi's `#browser` element.
   */
  constructor(document: Document, browser: HTMLElement) {
    this.#document = document;
    this.#browser = browser;
  }

  /**
   * Fades out the old colors; does nothing when the system reduces motion.
   *
   * @param old The palette shown before the change.
   */
  public from(old: Palette): void {
    this.stop();
    if (this.#document.defaultView?.matchMedia(REDUCED_MOTION).matches !== false) {
      return;
    }
    const layer = this.#document.createElement('div');
    if (typeof layer.animate !== 'function') {
      return;
    }
    layer.setAttribute(FADE_ATTRIBUTE, '');
    layer.setAttribute('aria-hidden', 'true');
    layer.style.setProperty('--vivarcdi-space', old.space);
    layer.style.setProperty('--vivarcdi-gradient', old.gradient === undefined ? 'none' : Palettes.css(old.gradient));
    layer.style.setProperty('--vivarcdi-grain', old.grain ?? 'none');
    this.#browser.append(layer);
    this.#layer = layer;
    layer.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' }).addEventListener('finish', () => layer.remove());
  }

  /**
   * Removes the layer of a fade that is still running.
   */
  public stop(): void {
    this.#layer?.remove();
    this.#layer = null;
  }
}
