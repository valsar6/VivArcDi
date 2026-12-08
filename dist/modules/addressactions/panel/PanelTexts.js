const PANEL_TEXTS = {
  panel: "Site controls",
  extensions: "Extensions",
  siteSettings: "Site settings",
  share: "Share",
  qrCode: "QR code",
  translate: "Translate",
  showOriginal: "Show original",
  capture: "Capture",
  copyImage: "Copy image",
  addExtensions: "Add extensions",
  more: "More",
  javascript: "JavaScript",
  popups: "Pop-ups",
  sound: "Sound",
  blocking: "Ad and tracker blocking",
  secure: "Secure",
  notSecure: "Not secure"
};
const PANEL_ITEMS = {
  run: "Run",
  pin: "Pin to the address field",
  unpin: "Unpin from the address field",
  "turn-off": "Turn off",
  "turn-on": "Turn on",
  options: "Options",
  "copy-link": "Copy link",
  email: "Send by email",
  "site-data": "Cookies and site data",
  "all-settings": "All site settings"
};
const PERMISSION_VALUES = {
  allow: "Allowed",
  block: "Blocked",
  ask: "Ask",
  sessionOnly: "Session only"
};
const BLOCKING_VALUES = {
  off: "Off",
  ad_blocking_1: "Light",
  ad_blocking_2: "Strong",
  ad_blocking_3: "Aggressive"
};
const PANEL_REASONS = {
  noApi: "Not available in this Vivaldi",
  noStatusBar: "Capture needs the status bar",
  noTranslateButton: "Translate needs its button in the address field",
  revertRefused: "Vivaldi could not show the original page",
  cannotTurnOff: "This extension cannot be turned off",
  changeFailed: "Could not change this extension",
  noOrigin: "Not available on this page"
};
const PANEL_LOGS = {
  extensionsUnread: "could not read the extensions",
  pageActionOff: (id, missing) => `page action ${id} is off: ${missing}`,
  translationError: (error) => `could not translate the page: ${error}`,
  revertError: (error) => `could not show the original page: ${error}`,
  extensionNotTurned: (turn, id) => `could not turn ${turn} extension ${id}`,
  settingFailed: (what, name) => `could not ${what} the setting ${name}`
};
export {
  BLOCKING_VALUES,
  PANEL_ITEMS,
  PANEL_LOGS,
  PANEL_REASONS,
  PANEL_TEXTS,
  PERMISSION_VALUES
};
