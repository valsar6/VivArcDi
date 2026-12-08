import { KeptElement } from '../../core/dom/KeptElement.js';
import type { SubtreeWatcher } from '../../core/dom/KeptElement.js';
import type { SelectorCatalog } from '../../core/dom/SelectorCatalog.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';
import { WAVES_REASON_ID, SettingsControls } from './SettingsControls.js';
import type { SettingsControlsDependencies } from './SettingsControls.js';

export {
  LIBRARY_WAVES_REASON_ID,
  NEUTRAL_WAVE,
  SETTINGS_BUTTON_ATTRIBUTE,
  SETTINGS_CARET_ATTRIBUTE,
  SETTINGS_ICON_ATTRIBUTE,
  SETTINGS_LABEL,
  SETTINGS_OPEN_ATTRIBUTE,
  SETTINGS_REASON_ATTRIBUTE,
  WAVES_REASON_ID,
  WAVES_STATE_ATTRIBUTE,
  WAVES_UNAVAILABLE_TEXT,
  WAVE_ICON_ATTRIBUTE,
} from './SettingsControls.js';

export const MISSING_PANEL_WARNING = 'the settings button is off: the selector catalog has no "panelBar"';

const PANEL_BAR = 'panelBar';
const BROWSER = 'browser';

/** What the panel bar rendering of the settings controls needs from the module and the window. */
export interface SettingsButtonDependencies extends SettingsControlsDependencies {
  readonly selectors: SelectorCatalog;
  readonly watch?: SubtreeWatcher;
  readonly timing?: FrameTiming;
}

export class SettingsButton {
  #deps: SettingsButtonDependencies;
  #controls: SettingsControls | null = null;
  #kept: KeptElement | null = null;

  /**
   * The VivArcDi Settings call to action at the end of the panel bar, inside the part of the bar
   * that the single column hides.
   *
   * @param dependencies The panel bar's catalog, the opener and the waves service.
   */
  constructor(dependencies: SettingsButtonDependencies) {
    this.#deps = dependencies;
  }

  /**
   * Draws the button and keeps it at the end of the panel bar.
   *
   * @returns False, after one warning, when the catalog names no panel bar.
   */
  public start(): boolean {
    if (!this.#deps.selectors.has(PANEL_BAR)) {
      this.#deps.logger.warn(MISSING_PANEL_WARNING);
      return false;
    }
    this.#controls = new SettingsControls(this.#deps, { reasonId: WAVES_REASON_ID });
    this.#keep(this.#controls.build());
    return true;
  }

  /** Removes the button and stops following the waves service. */
  public stop(): void {
    this.#controls?.stop();
    this.#controls = null;
    this.#kept?.stop();
    this.#kept = null;
  }

  #keep(container: HTMLElement): void {
    const { document, selectors, watch, timing } = this.#deps;
    this.#kept = new KeptElement(container, {
      parent: (): Element | null => document.querySelector(selectors.get(PANEL_BAR)),
      root: selectors.has(BROWSER) ? (document.querySelector(selectors.get(BROWSER)) ?? document) : document,
      ...(watch === undefined ? {} : { watch }),
      ...(timing === undefined ? {} : { timing }),
    });
    this.#kept.start();
  }
}
