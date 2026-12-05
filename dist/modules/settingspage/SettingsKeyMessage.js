import { hasEnvelope, parsePageMessage } from "../../shared/messages/PageMessage.js";
const SETTINGS_KEY_MESSAGE_TYPE = "vivarcdi-settings-key";
const SETTINGS_KEY_CONSOLE_PREFIX = "vivarcdi-settings-key:";
const isSettingsKeyMessage = (candidate) => hasEnvelope(candidate, SETTINGS_KEY_MESSAGE_TYPE);
function parseSettingsKeyMessage(value) {
  return parsePageMessage(value, SETTINGS_KEY_CONSOLE_PREFIX, isSettingsKeyMessage);
}
export {
  SETTINGS_KEY_CONSOLE_PREFIX,
  SETTINGS_KEY_MESSAGE_TYPE,
  parseSettingsKeyMessage
};
