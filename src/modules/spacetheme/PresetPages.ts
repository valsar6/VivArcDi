import { PanelDom } from './PanelDom.js';
import { SpacePresets } from './SpacePresets.js';
import type { Preset } from './SpacePresets.js';
import type { ThemeEditor } from './ThemeEditor.js';

export class PresetPages {
  /** The swatches of one page and the two arrows. */
  public readonly element: HTMLElement;

  #document: Document;
  #editor: ThemeEditor;
  #swatches: HTMLElement;
  #page: number;

  /**
   * The pages of ready colors. The page with the one in use is shown first.
   *
   * @param document The browser window document.
   * @param editor What a swatch is applied to.
   */
  constructor(document: Document, editor: ThemeEditor) {
    this.#document = document;
    this.#editor = editor;
    this.#page = Math.max(0, SpacePresets.pages.findIndex((page) => page.some((preset) => this.#inUse(preset))));
    this.element = PanelDom.box(document, 'vivarcdi-theme-presets');
    this.#swatches = PanelDom.box(document, 'vivarcdi-theme-swatches', { role: 'group', 'aria-label': 'Presets' });
    this.element.append(
      PanelDom.button(document, 'vivarcdi-theme-previous', 'Previous presets', () => this.#turn(-1)),
      this.#swatches,
      PanelDom.button(document, 'vivarcdi-theme-next', 'Next presets', () => this.#turn(1)),
    );
    this.#fill();
  }

  /**
   * Marks the swatch in use.
   */
  public render(): void {
    const presets = SpacePresets.pages[this.#page] ?? [];
    [...this.#swatches.children].forEach((swatch, index) => {
      const preset = presets[index];
      swatch.setAttribute('aria-pressed', String(preset !== undefined && this.#inUse(preset)));
    });
  }

  #turn(step: number): void {
    const { length } = SpacePresets.pages;
    this.#page = (this.#page + step + length) % length;
    this.#fill();
  }

  #fill(): void {
    this.#swatches.replaceChildren(...(SpacePresets.pages[this.#page] ?? []).map((preset) => this.#swatch(preset)));
    this.render();
  }

  #swatch(preset: Preset): HTMLElement {
    const swatch = PanelDom.button(this.#document, 'vivarcdi-theme-swatch', preset.label, () => this.#editor.apply(preset));
    swatch.setAttribute('data-vivarcdi-theme-preset', preset.label);
    swatch.style.setProperty('background', preset.background);
    return swatch;
  }

  #inUse({ palette, handles }: Preset): boolean {
    const { color } = this.#editor;
    return palette === color.preset && (palette !== undefined || JSON.stringify(handles) === JSON.stringify(color.handles));
  }
}
