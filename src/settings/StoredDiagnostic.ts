import { DIAGNOSTIC_FORMAT, DIAGNOSTIC_KEY } from '../core/boot/BootDiagnostic.js';
import type { StoredReader } from '../core/browser/StoredFormat.js';
import type { DiagnosticSource } from './SettingsServices.js';

export class StoredDiagnostic implements DiagnosticSource {
  #storage: StoredReader;

  /**
   * The boot summary the window saved under `vivarcdi.diagnostic`.
   *
   * @param storage The versioned storage of the page.
   */
  constructor(storage: StoredReader) {
    this.#storage = storage;
  }

  /**
   * @returns The saved summary, or undefined while none is saved.
   */
  public read(): Promise<string | undefined> {
    const { value } = this.#storage.read(DIAGNOSTIC_KEY, DIAGNOSTIC_FORMAT);
    return Promise.resolve(value === '' ? undefined : value);
  }
}
