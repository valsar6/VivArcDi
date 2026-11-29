class ToggleModuleCommand {
  id = "toggle-module";
  #choices;
  #module;
  #enabled;
  /**
   * @param choices Where the choice is saved.
   * @param module The module id.
   * @param enabled The new state.
   */
  constructor(choices, module, enabled) {
    this.#choices = choices;
    this.#module = module;
    this.#enabled = enabled;
  }
  unavailableReason() {
    return null;
  }
  async execute() {
    const saved = await this.#choices.set({ modules: { [this.#module]: this.#enabled } });
    return saved === "failed" ? { kind: "failed", message: "" } : { kind: "done" };
  }
  async undo() {
    await Promise.resolve();
  }
}
export {
  ToggleModuleCommand
};
