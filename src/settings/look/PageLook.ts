import type { Logger } from '../../core/support/Logger.js';
import { systemTimers } from '../../core/support/Timers.js';
import type { Timers } from '../../core/support/Timers.js';
import type { WindowColors } from '../../modules/settingspage/bridge/WindowColorsProtocol.js';
import type { WindowColorsApi } from '../WindowColorsClient.js';
import { NEUTRAL_COLORS, PageColors } from './PageColors.js';
import type { PageStyle } from './PageColors.js';

/** On the root of a page that has its colors; the stylesheet shows nothing before. */
export const COLORED_ATTRIBUTE = 'data-vivarcdi-colors';

/** How long the page waits for its window before it shows the neutral colors. */
export const COLORS_WAIT_MS = 300;

/** What the look of the page needs. */
export interface PageLookServices {
  /** The root element of the page, which carries the custom properties. */
  readonly root: HTMLElement;
  /** Whether the system asks for a dark page. */
  readonly prefersDark: () => boolean;
  readonly logger: Logger;
  readonly timers?: Timers;
}

/** Paints the settings page with the colors of its window. */
export class PageLook {
  readonly #root: HTMLElement;
  readonly #prefersDark: () => boolean;
  readonly #logger: Logger;
  readonly #timers: Timers;
  #wait: unknown = null;

  /** @param services What the look needs. */
  constructor({ root, prefersDark, logger, timers = systemTimers }: PageLookServices) {
    this.#root = root;
    this.#prefersDark = prefersDark;
    this.#logger = logger;
    this.#timers = timers;
  }

  /**
   * Asks the window for its colors and follows them. The page stays unpainted until they come, for at
   * most `COLORS_WAIT_MS`; then it takes the neutral colors, until the window answers. A refused request
   * does not cut the wait, because a window that is still starting sends its colors by itself.
   *
   * @param window The colors of the window, or null when the page cannot ask.
   */
  public start(window: WindowColorsApi | null): void {
    if (window === null) {
      this.#neutral();
      return;
    }
    this.#wait = this.#timers.set(() => this.#neutral(), COLORS_WAIT_MS);
    window.onChange((colors) => this.#wear(colors));
    window.read().then(
      (colors) => this.#wear(colors),
      (error: unknown) => this.#logger.warn('the window did not tell its colors', error),
    );
  }

  #wear(colors: WindowColors): void {
    const style = PageColors.of(colors);
    if (style === null) {
      this.#logger.warn('the page cannot read the colors of the window', colors);
      this.#neutral();
      return;
    }
    this.#paint(style);
  }

  #neutral(): void {
    this.#paint(PageColors.of(NEUTRAL_COLORS[this.#prefersDark() ? 'dark' : 'light']) as PageStyle);
  }

  #paint({ dark, properties }: PageStyle): void {
    this.#timers.clear(this.#wait);
    Object.entries(properties).forEach(([name, value]) => this.#root.style.setProperty(name, value));
    this.#root.style.setProperty('color-scheme', dark ? 'dark' : 'light');
    this.#root.setAttribute(COLORED_ATTRIBUTE, dark ? 'dark' : 'light');
  }
}
