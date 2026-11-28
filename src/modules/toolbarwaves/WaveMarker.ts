import type { WaveId } from './WaveStrategy.js';

export const WAVE_ATTRIBUTE = 'data-vivarcdi-wave';

export class WaveMarker {
  #document: Document;

  /**
   * Marks the page body with the chosen wave so the styles can follow it.
   *
   * @param document The document whose body is marked.
   */
  constructor(document: Document) {
    this.#document = document;
  }

  /**
   * Sets the mark to a wave, or removes it.
   *
   * @param id The chosen wave, or null for none.
   */
  public apply(id: WaveId | null): void {
    if (id === null) {
      this.remove();
      return;
    }
    this.#document.body.setAttribute(WAVE_ATTRIBUTE, id);
  }

  /** Removes the mark; nothing happens when it is not there. */
  public remove(): void {
    this.#document.body.removeAttribute(WAVE_ATTRIBUTE);
  }
}
