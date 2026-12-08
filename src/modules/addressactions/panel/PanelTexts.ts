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
  addExtensions: 'Add extensions',
  more: 'More',
  javascript: 'JavaScript',
  popups: 'Pop-ups',
  sound: 'Sound',
  blocking: 'Ad and tracker blocking',
  secure: 'Secure',
  notSecure: 'Not secure',
} as const;

/** The labels of the menu items, by item id. */
export const PANEL_ITEMS = {
  run: 'Run',
  pin: 'Pin to the address field',
  unpin: 'Unpin from the address field',
  'turn-off': 'Turn off',
  'turn-on': 'Turn on',
  options: 'Options',
  'copy-link': 'Copy link',
  email: 'Send by email',
  'site-data': 'Cookies and site data',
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
} as const;

/** The messages the panel logs. */
export const PANEL_LOGS = {
  extensionsUnread: 'could not read the extensions',
  pageActionOff: (id: string, missing: string): string => `page action ${id} is off: ${missing}`,
  translationError: (error: string): string => `could not translate the page: ${error}`,
  revertError: (error: string): string => `could not show the original page: ${error}`,
  extensionNotTurned: (turn: 'on' | 'off', id: string): string => `could not turn ${turn} extension ${id}`,
  settingFailed: (what: 'read' | 'change', name: string): string => `could not ${what} the setting ${name}`,
} as const;
