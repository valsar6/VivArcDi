import { BesideTabBar } from '../../shared/panels/BesideTabBar.js';
import type { PanelPlacement } from '../../shared/panels/BesideTabBar.js';
import { FULL, SCHEMES } from '../../shared/look/SpaceColor.js';
import type { Scheme } from '../../shared/look/SpaceColor.js';
import { ColorArea } from './ColorArea.js';
import { PanelDom } from './PanelDom.js';
import { PresetPages } from './PresetPages.js';
import type { Slider, ThemeEditor } from './ThemeEditor.js';

export const PANEL_ATTRIBUTE = 'data-vivarcdi-theme-panel';

const TITLE = 'Edit Theme Color';
const SLIDER_STEP = 5;
const SCHEME_LABELS: Record<Scheme, string> = { auto: 'Auto', light: 'Light', dark: 'Dark' };
const SLIDER_LABELS: Record<Slider, string> = { intensity: 'Intensity', grain: 'Grain' };

export class ThemePanel {
  #document: Document;
  #editor: ThemeEditor;
  #onClose: () => void;
  #element: HTMLElement;
  #renders: Array<() => void> = [];
  #onPress = (event: Event): void => {
    if (!this.#element.contains(event.target as Node | null)) {
      this.close();
    }
  };

  /**
   * The panel where the color of a workspace is chosen. Key presses stop here, so Vivaldi's
   * shortcuts do not see them. Escape and a press outside close it and keep the color.
   *
   * @param document The browser window document.
   * @param editor What the panel shows and changes.
   * @param onClose Called once, when the panel is gone.
   */
  constructor(document: Document, editor: ThemeEditor, onClose: () => void) {
    this.#document = document;
    this.#editor = editor;
    this.#onClose = onClose;
    this.#element = PanelDom.box(document, 'vivarcdi-theme-panel', { [PANEL_ATTRIBUTE]: '', role: 'dialog', 'aria-label': TITLE });
  }

  /**
   * Shows the panel and gives it the keyboard.
   *
   * @param parent The element the panel is added to.
   * @param placement Where the row of the workspace and the tab bar are.
   */
  public open(parent: HTMLElement, placement: PanelPlacement): void {
    const area = new ColorArea(this.#document, this.#editor);
    const presets = new PresetPages(this.#document, this.#editor);
    this.#element.append(this.#schemes(), area.element, presets.element, this.#slider('intensity'), this.#slider('grain'), this.#reset());
    this.#renders.push(() => area.render(), () => presets.render());
    this.#element.addEventListener('keydown', (event) => this.#key(event));
    this.#document.addEventListener('keydown', this.#onEscape, true);
    this.#document.addEventListener('mousedown', this.#onPress, true);
    this.#editor.follow(() => this.#render());
    parent.append(this.#element);
    this.#render();
    BesideTabBar.place(this.#element, placement);
    area.focus();
  }

  /**
   * Stores a color still being changed and removes the panel.
   */
  public close(): void {
    if (this.#element.isConnected) {
      this.#document.removeEventListener('mousedown', this.#onPress, true);
      this.#document.removeEventListener('keydown', this.#onEscape, true);
      this.#editor.follow(() => undefined);
      this.#element.remove();
      this.#editor.commit();
      this.#onClose();
    }
  }

  #render(): void {
    this.#renders.forEach((render) => render());
  }

  #schemes(): HTMLElement {
    const group = PanelDom.box(this.#document, 'vivarcdi-theme-schemes', { role: 'group', 'aria-label': 'Mode' });
    SCHEMES.forEach((scheme) => {
      const button = PanelDom.button(this.#document, 'vivarcdi-theme-scheme', SCHEME_LABELS[scheme], () => this.#editor.setScheme(scheme));
      button.textContent = SCHEME_LABELS[scheme];
      this.#renders.push(() => button.setAttribute('aria-pressed', String(this.#editor.color.scheme === scheme)));
      group.append(button);
    });
    return group;
  }

  #slider(slider: Slider): HTMLElement {
    const label = this.#document.createElement('label');
    label.className = 'vivarcdi-theme-slider';
    const name = this.#document.createElement('span');
    name.textContent = SLIDER_LABELS[slider];
    const input = this.#document.createElement('input');
    const attributes = { type: 'range', min: '0', max: String(FULL), step: String(SLIDER_STEP), 'data-vivarcdi-theme-slider': slider };
    Object.entries(attributes).forEach(([key, value]) => input.setAttribute(key, value));
    input.addEventListener('input', () => this.#editor.slide(slider, Number(input.value)));
    input.addEventListener('change', () => this.#editor.commit());
    this.#renders.push(() => (input.value = String(this.#editor.color[slider])));
    label.append(name, input);
    return label;
  }

  #reset(): HTMLElement {
    const button = PanelDom.button(this.#document, 'vivarcdi-theme-reset', 'Reset color', () => this.#editor.reset());
    button.textContent = 'Reset color';
    this.#renders.push(() => (button.disabled = !this.#editor.colored));
    return button;
  }

  #onEscape = (event: KeyboardEvent): void => {
    if (event.key === 'Escape') {
      this.#key(event);
    }
  };

  #key(event: KeyboardEvent): void {
    event.stopPropagation();
    if (event.key === 'Escape') {
      event.preventDefault();
      this.close();
    }
  }
}
