import { ShortcutKeys } from '../core/dom/ShortcutKeys.js';
import { ARCHIVE_CONSOLE_PREFIX, ARCHIVE_MESSAGE_TYPE } from '../modules/today/ArchiveMessage.js';
import { forwardKeys } from './lib/ForwardKeys.js';
import { PageInstall } from './lib/PageInstall.js';

const INSTALL = new PageInstall('vivarcdi.archive.keys');

/**
 * Forwards Cmd/Ctrl+Shift+A and Cmd/Ctrl+Shift+K from a tab's page to Vivaldi's interface, which
 * opens the archive panel or clears the Today tabs. Replaces a previous installation.
 *
 * @param token Secret that proves a message comes from this script.
 */
export function install(token: string): void {
  INSTALL.replace(
    forwardKeys((event) => {
      const action = ShortcutKeys.isCommandShift(event, 'a') ? 'open' : ShortcutKeys.isCommandShift(event, 'k') ? 'clear' : null;
      return action === null ? null : { type: ARCHIVE_MESSAGE_TYPE, token, action };
    }, ARCHIVE_CONSOLE_PREFIX),
  );
}

/**
 * Stops forwarding and leaves the page as it was.
 */
export function uninstall(): void {
  INSTALL.remove();
}
