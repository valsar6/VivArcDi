class ChooseWaveCommand {
  id = "choose-wave";
  #waves;
  #wave;
  #confirmed;
  /**
   * @param waves The waves, over the bridge.
   * @param wave The wave to choose.
   * @param confirmed Whether the user confirmed the replacement of the buttons.
   */
  constructor(waves, wave, confirmed) {
    this.#waves = waves;
    this.#wave = wave;
    this.#confirmed = confirmed;
  }
  unavailableReason() {
    return null;
  }
  async execute() {
    try {
      await this.#waves.choose(this.#wave, { confirmed: this.#confirmed });
      return { kind: "done" };
    } catch (error) {
      return { kind: "failed", message: error instanceof Error ? error.message : String(error) };
    }
  }
  async undo() {
    await Promise.resolve();
  }
}
export {
  ChooseWaveCommand
};
