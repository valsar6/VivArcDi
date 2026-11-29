const WAVE_ATTRIBUTE = "data-vivarcdi-wave";
class WaveMarker {
  #document;
  /**
   * Marks the page body with the chosen wave so the styles can follow it.
   *
   * @param document The document whose body is marked.
   */
  constructor(document) {
    this.#document = document;
  }
  /**
   * Sets the mark to a wave, or removes it.
   *
   * @param id The chosen wave, or null for none.
   */
  apply(id) {
    if (id === null) {
      this.remove();
      return;
    }
    this.#document.body.setAttribute(WAVE_ATTRIBUTE, id);
  }
  /** Removes the mark; nothing happens when it is not there. */
  remove() {
    this.#document.body.removeAttribute(WAVE_ATTRIBUTE);
  }
}
export {
  WAVE_ATTRIBUTE,
  WaveMarker
};
