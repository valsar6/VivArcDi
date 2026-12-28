import { FrameTask } from '../../core/support/FrameTask.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';

export class ThemeScheme {
  #browser: HTMLElement;
  #darkSelector: string;
  #timing: FrameTiming | undefined;
  #observer: MutationObserver | null = null;
  #task: FrameTask | null = null;

  /**
   * Tells whether the Vivaldi theme in use is dark, from the mark that Vivaldi puts on its root. It
   * follows a change of theme, by the user, by a schedule or by the system.
   *
   * @param browser Vivaldi's `#browser` element.
   * @param darkSelector The selector that the root matches with a dark theme.
   * @param timing Frame scheduling functions, replaceable in tests.
   */
  constructor(browser: HTMLElement, darkSelector: string, timing?: FrameTiming) {
    this.#browser = browser;
    this.#darkSelector = darkSelector;
    this.#timing = timing;
  }

  /**
   * @returns Whether the theme in use is dark.
   */
  public get dark(): boolean {
    return this.#browser.matches(this.#darkSelector);
  }

  /**
   * Starts watching the theme.
   *
   * @param onChange Called when the theme goes from light to dark or back, not at other changes of the root.
   */
  public start(onChange: () => void): void {
    this.stop();
    let known = this.dark;
    const task = new FrameTask(() => {
      if (this.dark !== known) {
        known = this.dark;
        onChange();
      }
    }, this.#timing);
    this.#task = task;
    this.#observer = new MutationObserver(() => task.request());
    this.#observer.observe(this.#browser, { attributes: true, attributeFilter: ['class'] });
  }

  /**
   * Stops watching the theme.
   */
  public stop(): void {
    this.#observer?.disconnect();
    this.#observer = null;
    this.#task?.cancel();
    this.#task = null;
  }
}
