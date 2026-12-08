class WindowIdentity {
  /**
   * @param isPrivate Whether this is a private window; a window of unknown kind counts as one.
   * @param id The id of this window, when it is known.
   */
  constructor(isPrivate, id) {
    this.isPrivate = isPrivate;
    this.id = id;
  }
  isPrivate;
  id;
  /**
   * @param windows The `chrome.windows` of this window.
   * @param logger Receives the failure of the read.
   * @returns What this window is; never rejects.
   */
  static async read(windows, logger) {
    if (!windows.available) {
      return new WindowIdentity(true);
    }
    try {
      const { id, incognito } = await windows.current();
      return new WindowIdentity(incognito !== false, id);
    } catch (error) {
      logger.error("could not tell the kind of this window: it counts as private", error);
      return new WindowIdentity(true);
    }
  }
  /**
   * @returns The id of this window; rejects when the window has none.
   */
  requireId() {
    return this.id === void 0 ? Promise.reject(new Error("The current window has no id")) : Promise.resolve(this.id);
  }
}
export {
  WindowIdentity
};
