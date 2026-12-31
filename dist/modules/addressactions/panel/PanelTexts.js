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
  more: "More",
  javascript: "JavaScript",
  popups: "Pop-ups",
  sound: "Sound",
  blocking: "Ads and trackers",
  secure: "Secure connection",
  notSecure: "Not secure",
  vivaldiPage: "Vivaldi page",
  localFile: "Local file",
  manage: "Manage",
  turnedOff: (count) => `${count} turned off`,
  pinnedState: "pinned",
  turnedOffState: "turned off",
  tileHint: "right-click for options",
  reloadToApply: "Reload to apply",
  reload: "Reload",
  reset: "Reset",
  siteData: "Cookies and site data",
  back: "Back",
  cookies: "Cookies",
  storages: "Storages",
  clearSiteData: "Clear site data",
  clearing: "Clearing\u2026",
  allSiteData: "All site data",
  siteDataLoading: "\u2026",
  siteDataCleared: "Site data cleared",
  copied: "Copied"
};
const PANEL_FAILURES = {
  share: "Could not share the page",
  email: "Could not open the email",
  qrCode: "Could not make the QR code",
  copyImage: "Could not copy the image",
  extensions: "Could not read the extensions",
  turn: "Could not change this extension",
  options: "Could not open the options",
  extensionsPage: "Could not open the extensions page",
  settingRead: "Could not read the site settings",
  settingChange: "Could not change the setting",
  reload: "Could not reload the page",
  siteData: "Could not show the site data",
  siteDataRead: "Could not read the site data",
  siteDataClear: "Could not clear the site data",
  siteSettings: "Could not open the site settings"
};
const PANEL_ITEMS = {
  pin: "Pin to the address field",
  unpin: "Unpin from the address field",
  "turn-off": "Turn off",
  "turn-on": "Turn on",
  options: "Options",
  "copy-link": "Copy link",
  email: "Send by email",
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
  noOrigin: "Not available on this page",
  siteDataReading: "Reading the site data\u2026",
  siteDataEmpty: "Nothing stored for this site."
};
const PANEL_LOGS = {
  extensionsUnread: "could not read the extensions",
  pageActionOff: (id, missing) => `page action ${id} is off: ${missing}`,
  translationError: (error) => `could not translate the page: ${error}`,
  revertError: (error) => `could not show the original page: ${error}`,
  extensionNotTurned: (turn, id) => `could not turn ${turn} extension ${id}`,
  settingFailed: (what, name) => `could not ${what} the setting ${name}`,
  siteDataRead: "could not read the site data",
  siteDataClear: "could not clear the site data",
  siteDataReload: "could not reload the page after clearing the site data"
};
export {
  BLOCKING_VALUES,
  PANEL_FAILURES,
  PANEL_ITEMS,
  PANEL_LOGS,
  PANEL_REASONS,
  PANEL_TEXTS,
  PERMISSION_VALUES
};
