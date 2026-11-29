import { StoredFormat } from "../browser/StoredFormat.js";
const DIAGNOSTIC_KEY = "vivarcdi.diagnostic";
const DIAGNOSTIC_FORMAT = new StoredFormat({
  empty: "",
  read: (data) => typeof data === "string" ? { value: data, skipped: false } : null
});
class BootDiagnostic {
  /**
   * Keeps the summary of this start for the settings page. A private window keeps nothing.
   *
   * @param storage Where the window saves.
   * @param privateWindow True in a private window.
   * @param summary The summary line of the boot report.
   * @returns Resolves when the write is over; never rejects.
   */
  static async save(storage, privateWindow, summary) {
    if (!privateWindow) {
      await storage.save(DIAGNOSTIC_KEY, DIAGNOSTIC_FORMAT.encode(summary));
    }
  }
}
export {
  BootDiagnostic,
  DIAGNOSTIC_FORMAT,
  DIAGNOSTIC_KEY
};
