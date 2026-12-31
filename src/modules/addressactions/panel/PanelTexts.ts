/** Every name, label and tooltip of the site controls panel. */
export const PANEL_TEXTS = {
  panel: 'Site controls',
  extensions: 'Extensions',
  siteSettings: 'Site settings',
  share: 'Share',
  qrCode: 'QR code',
  translate: 'Translate',
  showOriginal: 'Show original',
  capture: 'Capture',
  copyImage: 'Copy image',
  more: 'More',
  javascript: 'JavaScript',
  popups: 'Pop-ups',
  sound: 'Sound',
  blocking: 'Ads and trackers',
  secure: 'Secure connection',
  notSecure: 'Not secure',
  vivaldiPage: 'Vivaldi page',
  localFile: 'Local file',
  manage: 'Manage',
  turnedOff: (count: number): string => `${count} turned off`,
  pinnedState: 'pinned',
  turnedOffState: 'turned off',
  tileHint: 'right-click for options',
  reloadToApply: 'Reload to apply',
  reload: 'Reload',
  reset: 'Reset',
  siteData: 'Cookies and site data',
  back: 'Back',
  cookies: 'Cookies',
  storages: 'Storages',
  clearSiteData: 'Clear site data',
  clearing: 'Clearing…',
  allSiteData: 'All site data',
  siteDataLoading: '…',
  siteDataCleared: 'Site data cleared',
  copied: 'Copied',
} as const;

/** What the status line says when an action or a change fails. */
export const PANEL_FAILURES = {
  share: 'Could not share the page',
  email: 'Could not open the email',
  qrCode: 'Could not make the QR code',
  copyImage: 'Could not copy the image',
  extensions: 'Could not read the extensions',
  turn: 'Could not change this extension',
  options: 'Could not open the options',
  extensionsPage: 'Could not open the extensions page',
  settingRead: 'Could not read the site settings',
  settingChange: 'Could not change the setting',
  reload: 'Could not reload the page',
  siteData: 'Could not show the site data',
  siteDataRead: 'Could not read the site data',
  siteDataClear: 'Could not clear the site data',
  siteSettings: 'Could not open the site settings',
} as const;

/** The labels of the menu items, by item id. */
export const PANEL_ITEMS = {
  pin: 'Pin to the address field',
  unpin: 'Unpin from the address field',
  'turn-off': 'Turn off',
  'turn-on': 'Turn on',
  options: 'Options',
  'copy-link': 'Copy link',
  email: 'Send by email',
  'all-settings': 'All site settings',
} as const;

/** The value of a permission row, by content setting. */
export const PERMISSION_VALUES = {
  allow: 'Allowed',
  block: 'Blocked',
  ask: 'Ask',
  sessionOnly: 'Session only',
} as const;

/** The value of the blocking row, by blocking category; `off` is the choice without a category. */
export const BLOCKING_VALUES = {
  off: 'Off',
  ad_blocking_1: 'Light',
  ad_blocking_2: 'Strong',
  ad_blocking_3: 'Aggressive',
} as const;

/** Why a control of the panel is off. */
export const PANEL_REASONS = {
  noApi: 'Not available in this Vivaldi',
  noStatusBar: 'Capture needs the status bar',
  noTranslateButton: 'Translate needs its button in the address field',
  revertRefused: 'Vivaldi could not show the original page',
  cannotTurnOff: 'This extension cannot be turned off',
  changeFailed: 'Could not change this extension',
  noOrigin: 'Not available on this page',
  siteDataReading: 'Reading the site data…',
  siteDataEmpty: 'Nothing stored for this site.',
} as const;

/** The messages the panel logs. */
export const PANEL_LOGS = {
  extensionsUnread: 'could not read the extensions',
  pageActionOff: (id: string, missing: string): string => `page action ${id} is off: ${missing}`,
  translationError: (error: string): string => `could not translate the page: ${error}`,
  revertError: (error: string): string => `could not show the original page: ${error}`,
  extensionNotTurned: (turn: 'on' | 'off', id: string): string => `could not turn ${turn} extension ${id}`,
  settingFailed: (what: 'read' | 'change', name: string): string => `could not ${what} the setting ${name}`,
  siteDataRead: 'could not read the site data',
  siteDataClear: 'could not clear the site data',
  siteDataReload: 'could not reload the page after clearing the site data',
} as const;
