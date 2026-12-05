import { hasEnvelope, parsePageMessage } from '../../shared/messages/PageMessage.js';

export const SETTINGS_KEY_MESSAGE_TYPE = 'vivarcdi-settings-key';
export const SETTINGS_KEY_CONSOLE_PREFIX = 'vivarcdi-settings-key:';

export interface SettingsKeyMessage extends Record<string, unknown> {
  /** Always `vivarcdi-settings-key`. */
  type: typeof SETTINGS_KEY_MESSAGE_TYPE;
  /** Secret that proves the message comes from the injected script. */
  token: string;
}

const isSettingsKeyMessage = (candidate: Record<string, unknown>): candidate is SettingsKeyMessage =>
  hasEnvelope(candidate, SETTINGS_KEY_MESSAGE_TYPE);

/**
 * Reads a message of the `settings-keys` page script, sent through `chrome.runtime` or the console.
 *
 * @param value A runtime message or a console line.
 * @returns The message, or null when it is not one.
 */
export function parseSettingsKeyMessage(value: unknown): SettingsKeyMessage | null {
  return parsePageMessage(value, SETTINGS_KEY_CONSOLE_PREFIX, isSettingsKeyMessage);
}
