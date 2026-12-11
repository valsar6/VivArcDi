/**
 * The scenarios that open the extension popup, by name: they are skipped, not run, when the root check
 * `extension popup opens` fails because the selector matched nothing or the popup did not attach.
 */
export const EXTENSION_POPUP_DEPENDENTS: readonly string[] = [
  'address buttons open their popup in a top and bottom bar',
  'address buttons open their popup with a narrow bar',
  'both popup windows close by outside click and by the close button',
  'extension popup follows its shortcut and leaves no style',
  'extension popup opens under its shortcut',
  'extension shortcut opens the extension action',
  'large extension popup stays inside the window',
  'popup follows its button while the list scrolls',
  'popup window follows a resized browser window',
  'popup window is placed for the right, compact and bottom bars',
  'popup window keeps the sidebar still',
  'the strip returns to its size after each popup closes',
];
