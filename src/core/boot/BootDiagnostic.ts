import type { SavingStorage } from '../browser/SavingStorage.js';
import { StoredFormat } from '../browser/StoredFormat.js';
import type { Readout } from '../browser/StoredFormat.js';

/** The key under which the boot summary is kept for the settings page. */
export const DIAGNOSTIC_KEY = 'vivarcdi.diagnostic';

/** The format of the saved boot summary: one text, empty while nothing is saved. */
export const DIAGNOSTIC_FORMAT = new StoredFormat<string>({
  empty: '',
  read: (data): Readout<string> | null => (typeof data === 'string' ? { value: data, skipped: false } : null),
});

export class BootDiagnostic {
  /**
   * Keeps the summary of this start for the settings page. A private window keeps nothing.
   *
   * @param storage Where the window saves.
   * @param privateWindow True in a private window.
   * @param summary The summary line of the boot report.
   * @returns Resolves when the write is over; never rejects.
   */
  public static async save(storage: SavingStorage, privateWindow: boolean, summary: string): Promise<void> {
    if (!privateWindow) {
      await storage.save(DIAGNOSTIC_KEY, DIAGNOSTIC_FORMAT.encode(summary));
    }
  }
}
