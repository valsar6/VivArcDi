import { sendToInterface } from './PageChannel.js';
import type { InterfaceMessage } from './PageChannel.js';
import { PageListener } from './PageInstall.js';
import type { PageHook } from './PageInstall.js';

/**
 * Takes chosen key presses away from the page and sends them to Vivaldi's interface. A press the page
 * already handled, and every press `messageFor` does not recognize, is left alone.
 *
 * @param messageFor Maps a key press to the message to send, or null.
 * @param consolePrefix Prefix of the console line, used where runtime messages are missing.
 * @returns The hook to keep in a `PageInstall`.
 */
export function forwardKeys(messageFor: (event: KeyboardEvent) => InterfaceMessage | null, consolePrefix: string): PageHook {
  return new PageListener('keydown', (event) => {
    const message = event.defaultPrevented ? null : messageFor(event);
    if (message !== null) {
      event.preventDefault();
      event.stopImmediatePropagation();
      sendToInterface(message, consolePrefix);
    }
  });
}
