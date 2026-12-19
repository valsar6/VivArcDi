import type { Driver } from './Driver.js';
import { LAB_WINDOW_SIZE } from './LabWindow.js';
import type { LabWindowControl } from './LabWindow.js';
import type { Report } from './Report.js';

export interface PinParts {
  driver: Driver;
  window: LabWindowControl;
  first: boolean;
  report: Report;
  pinExtensions: (driver: Driver) => Promise<void>;
}

/**
 * Pins the lab window to its size, notes it on the first launch and pins the extensions.
 *
 * @param parts The driver, the window control and where to report.
 * @throws {Error} When the window is smaller than the lab size.
 */
export async function pinWindow({ driver, window, first, report, pinExtensions }: PinParts): Promise<void> {
  if (!(await window.pin())) {
    const inner = await window.inner();
    throw new Error(`the lab window is too small: expected at least ${LAB_WINDOW_SIZE.width}x${LAB_WINDOW_SIZE.height}, got ${inner.width}x${inner.height}`);
  }
  if (first) {
    report.addNote(`Window at the start of the run: ${await window.describe()}`);
  }
  await pinExtensions(driver);
}
