import type { CdpConnection } from './cdp/CdpConnection.js';
import { shorten, unreadable } from './WindowProbe.js';

const MARKERS_EXPRESSION = 'JSON.stringify(window.__vivarcdiLab ?? null)';
const MARKER_WIDTH = 500;

/**
 * Reads the markers the lab bootstrap wrote into a window.
 *
 * @param cdp A connection to the window.
 * @returns The markers as JSON cut to 500 characters, `null` when there are none, or why they could not be read.
 */
export async function readMarkers(cdp: CdpConnection): Promise<string> {
  return cdp
    .send('Runtime.evaluate', { expression: MARKERS_EXPRESSION, returnByValue: true })
    .then((reply) => {
      const value = (reply['result'] as { value?: unknown } | undefined)?.value;
      return typeof value === 'string' ? shorten(value, MARKER_WIDTH) : 'unreadable';
    })
    .catch(unreadable);
}
