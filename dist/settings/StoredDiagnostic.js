import { DIAGNOSTIC_FORMAT, DIAGNOSTIC_KEY } from "../core/boot/BootDiagnostic.js";
class StoredDiagnostic {
  #storage;
  /**
   * The boot summary the window saved under `vivarcdi.diagnostic`.
   *
   * @param storage The versioned storage of the page.
   */
  constructor(storage) {
    this.#storage = storage;
  }
  /**
   * @returns The saved summary, or undefined while none is saved.
   */
  read() {
    const { value } = this.#storage.read(DIAGNOSTIC_KEY, DIAGNOSTIC_FORMAT);
    return Promise.resolve(value === "" ? void 0 : value);
  }
}
export {
  StoredDiagnostic
};
