import { AddressIcons } from '../AddressIcons.js';
import type { PANEL_ITEMS } from './PanelTexts.js';

const SIZE = 16;
const STROKE_WIDTH = 1.5;

const SHARE_PATHS = ['M8 10V2.5', 'M5 5l3-3 3 3', 'M5 7.5H3.5v6h9v-6H11'];

const QR_PATHS = [
  'M2.5 2.5h4v4h-4z',
  'M9.5 2.5h4v4h-4z',
  'M2.5 9.5h4v4h-4z',
  'M9.5 9.5h1.5v1.5H9.5z',
  'M12 12h1.5v1.5H12z',
  'M13.5 9.5v.5',
  'M9.5 13.5h.5',
];

const CAPTURE_PATHS = [
  'M2.5 5V2.5H5',
  'M11 2.5h2.5V5',
  'M13.5 11v2.5H11',
  'M5 13.5H2.5V11',
  'M5.5 5.5h5v5h-5z',
];

const JAVASCRIPT_PATHS = ['M5.5 4.5L2 8l3.5 3.5', 'M10.5 4.5L14 8l-3.5 3.5'];

const POPUPS_PATHS = ['M5.5 2.5h8v8h-8z', 'M10.5 13.5h-8v-8'];

const SOUND_PATHS = ['M2.5 6h2L8 3v10l-3.5-3h-2z', 'M10.5 5.5a3.5 3.5 0 0 1 0 5', 'M12 3.5a6 6 0 0 1 0 9'];

const BLOCKING_PATHS = ['M8 2l5 2v4c0 3-2 5-5 6-3-1-5-3-5-6V4z', 'M5.5 8h5'];

const MORE_PATHS = ['M3.5 8h.01', 'M8 8h.01', 'M12.5 8h.01'];

const PIN_PATHS = ['M6 2.5h4l-.5 4 2.2 2.5H4.3l2.2-2.5z', 'M8 9v4.5'];

const POWER_PATHS = ['M8 2.5v5', 'M5 4.4a4.7 4.7 0 1 0 6 0'];

const OPTIONS_PATHS = ['M2.5 4.5h11', 'M2.5 8h11', 'M2.5 11.5h7'];

const EMAIL_PATHS = ['M2.5 4h11v8.5h-11z', 'M2.5 4.5L8 9l5.5-4.5'];

const SITE_DATA_PATHS = [
  'M8 2.5a5.5 5.5 0 1 0 5.5 5.5 2.7 2.7 0 0 1-2.9-2.6A2.7 2.7 0 0 1 8 2.5z',
  'M6 7h.01',
  'M6.5 10.5h.01',
  'M10 10h.01',
];

const BACK_PATHS = ['M9.5 3.5L5 8l4.5 4.5'];

const STORAGE_PATHS = ['M2.5 4.5h11v2h-11z', 'M3.5 6.5v6h9v-6', 'M6.5 9.5h3'];

const TRASH_PATHS = [
  'M3 4.5h10',
  'M6.5 4.5V3h3v1.5',
  'M4.5 4.5l.5 8.5h6l.5-8.5',
  'M6.5 7v3.5',
  'M9.5 7v3.5',
];

const EXTERNAL_PATHS = ['M6.5 3.5h-3v9h9v-3', 'M9 3.5h3.5V7', 'M12.5 3.5L7.5 8.5'];

const svg = (paths: readonly string[]): string =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${SIZE} ${SIZE}" width="${SIZE}" height="${SIZE}" fill="none" ` +
  `stroke="currentColor" stroke-width="${STROKE_WIDTH}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">` +
  `${paths.map((path) => `<path d="${path}"/>`).join('')}</svg>`;

const ITEM_ICONS: Readonly<Record<keyof typeof PANEL_ITEMS, string>> = {
  pin: svg(PIN_PATHS),
  unpin: svg(PIN_PATHS),
  'turn-off': svg(POWER_PATHS),
  'turn-on': svg(POWER_PATHS),
  options: svg(OPTIONS_PATHS),
  'copy-link': AddressIcons.copyLink,
  email: svg(EMAIL_PATHS),
  'all-settings': AddressIcons.siteControls,
};

/** The drawings of the site controls panel, in the color of the text around them. */
export class PanelIcons {
  /** The share page action. */
  public static readonly share = svg(SHARE_PATHS);

  /** The QR code page action. */
  public static readonly qrCode = svg(QR_PATHS);

  /** The translate page action, also while it reads Show original. */
  public static readonly translate = AddressIcons.translate;

  /** The capture page action. */
  public static readonly capture = svg(CAPTURE_PATHS);

  /** The Cookies and site data button. */
  public static readonly siteData = svg(SITE_DATA_PATHS);

  /** The Back button of the site data dialog. */
  public static readonly back = svg(BACK_PATHS);

  /** The Storages row of the site data dialog. */
  public static readonly storage = svg(STORAGE_PATHS);

  /** The Clear site data button. */
  public static readonly trash = svg(TRASH_PATHS);

  /** The All site data button. */
  public static readonly external = svg(EXTERNAL_PATHS);

  /** The JavaScript row. */
  public static readonly javascript = svg(JAVASCRIPT_PATHS);

  /** The pop-ups row. */
  public static readonly popups = svg(POPUPS_PATHS);

  /** The sound row. */
  public static readonly sound = svg(SOUND_PATHS);

  /** The ad and tracker blocking row. */
  public static readonly blocking = svg(BLOCKING_PATHS);

  /** The three dots of the More button. */
  public static readonly more = svg(MORE_PATHS);

  /** The menu items, by item id. */
  public static readonly items: Readonly<Partial<Record<string, string>>> = ITEM_ICONS;
}
