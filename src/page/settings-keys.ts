import { SETTINGS_KEY_CONSOLE_PREFIX, SETTINGS_KEY_MESSAGE_TYPE } from '../modules/settingspage/SettingsKeyMessage.js';
import { ShortcutPattern } from '../modules/settingspage/ShortcutPattern.js';
import { forwardKeys } from './lib/ForwardKeys.js';
import { PageInstall } from './lib/PageInstall.js';

const INSTALL = new PageInstall('vivarcdi.settings.keys');

/**
 * Forwards the settings page shortcut from a tab's page to Vivaldi's interface. A key event made by
 * the page itself is ignored. Replaces a previous installation; a shortcut that is not a combination
 * installs nothing.
 *
 * @param settings The secret that proves a message comes from this script, and the combination.
 */
export function install({ token, shortcut }: { token: string; shortcut: string }): void {
  const pattern = ShortcutPattern.parse(shortcut);
  if (pattern === null) {
    INSTALL.remove();
    return;
  }
  INSTALL.replace(
    forwardKeys(
      (event) => (event.isTrusted !== false && pattern.matches(event) ? { type: SETTINGS_KEY_MESSAGE_TYPE, token } : null),
      SETTINGS_KEY_CONSOLE_PREFIX,
    ),
  );
}

/**
 * Stops forwarding and leaves the page as it was.
 */
export function uninstall(): void {
  INSTALL.remove();
}
