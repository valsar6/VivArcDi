import { MAX_HANDLES } from '../../shared/look/SpaceColor.js';
import type { Handle } from '../../shared/look/SpaceColor.js';
import { ColorField } from './ColorField.js';
import { PanelDom } from './PanelDom.js';
import { LIGHT_LIGHTNESS } from './SpacePalette.js';
import type { ThemeEditor } from './ThemeEditor.js';

const STEP = 0.01;
const LARGE_STEP = 0.1;
const PERCENT = 100;
const TURN = 360;
const ARROWS: Record<string, Handle> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};

const percent = (share: number): string => `${share * PERCENT}%`;

export class ColorArea {
  /** The area with its handles and the two buttons that change their number. */
  public readonly element: HTMLElement;

  #document: Document;
  #editor: ThemeEditor;
  #field: HTMLElement;
  #handles: HTMLElement[] = [];
  #more: HTMLButtonElement;
  #fewer: HTMLButtonElement;
  #dragged: number | null = null;

  /**
   * The area of the colors: a drag or the arrow keys move a handle, and the color follows.
   *
   * @param document The browser window document.
   * @param editor What the handles belong to.
   */
  constructor(document: Document, editor: ThemeEditor) {
    this.#document = document;
    this.#editor = editor;
    this.element = PanelDom.box(document, 'vivarcdi-theme-colors');
    this.#field = PanelDom.box(document, 'vivarcdi-theme-field', { 'data-vivarcdi-theme-field': '' });
    this.#fewer = PanelDom.button(document, 'vivarcdi-theme-fewer', 'Remove a color', () => editor.remove());
    this.#more = PanelDom.button(document, 'vivarcdi-theme-more', 'Add a color', () => editor.add());
    const count = PanelDom.box(document, 'vivarcdi-theme-count');
    count.append(this.#fewer, this.#more);
    this.element.append(this.#field, count);
    this.#listen();
  }

  /**
   * Gives the keyboard to the first handle.
   */
  public focus(): void {
    this.#handles[0]?.focus({ preventScroll: true });
  }

  /**
   * Shows the colors of the editor.
   */
  public render(): void {
    const { handles } = this.#editor.color;
    this.#handles.splice(handles.length).forEach((element) => element.remove());
    handles.forEach((handle, index) => this.#show(this.#handles[index] ?? this.#create(), handle, index));
    this.#fewer.disabled = handles.length === 1;
    this.#more.disabled = handles.length === MAX_HANDLES;
  }

  #create(): HTMLElement {
    const element = PanelDom.box(this.#document, 'vivarcdi-theme-handle', {
      role: 'slider',
      tabindex: '0',
      'aria-valuemin': '0',
      'aria-valuemax': String(TURN),
      'data-vivarcdi-theme-handle': '',
    });
    this.#handles.push(element);
    this.#field.append(element);
    return element;
  }

  #show(element: HTMLElement, handle: Handle, index: number): void {
    const hue = Math.round(handle.x * TURN);
    element.setAttribute('aria-label', `Color ${index + 1}`);
    element.setAttribute('aria-valuenow', String(hue));
    element.setAttribute('aria-valuetext', `Hue ${hue}, saturation ${Math.round((1 - handle.y) * PERCENT)}%`);
    element.style.setProperty('left', percent(handle.x));
    element.style.setProperty('top', percent(handle.y));
    element.style.setProperty('background-color', ColorField.colorAt(handle, LIGHT_LIGHTNESS));
  }

  #listen(): void {
    const field = this.#field;
    field.addEventListener('pointerdown', (event) => this.#press(event));
    field.addEventListener('pointermove', (event) => this.#drag(event));
    field.addEventListener('pointerup', () => this.#release());
    field.addEventListener('pointercancel', () => this.#release());
    field.addEventListener('keydown', (event) => this.#key(event));
    field.addEventListener('keyup', () => this.#editor.commit());
  }

  #press(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    const pressed = this.#handles.indexOf(event.target as HTMLElement);
    this.#dragged = pressed === -1 ? this.#nearest(this.#at(event)) : pressed;
    this.#handles[this.#dragged]?.focus({ preventScroll: true });
    this.#field.setPointerCapture(event.pointerId);
    if (pressed === -1) {
      this.#drag(event);
    }
  }

  #drag(event: PointerEvent): void {
    if (this.#dragged !== null) {
      this.#editor.move(this.#dragged, this.#at(event));
    }
  }

  #release(): void {
    this.#dragged = null;
    this.#editor.commit();
  }

  #key(event: KeyboardEvent): void {
    const arrow = ARROWS[event.key];
    const index = this.#handles.indexOf(event.target as HTMLElement);
    const handle = this.#editor.color.handles[index];
    if (arrow === undefined || handle === undefined) {
      return;
    }
    event.preventDefault();
    const step = event.shiftKey ? LARGE_STEP : STEP;
    this.#editor.move(index, { x: handle.x + arrow.x * step, y: handle.y + arrow.y * step });
  }

  #at({ clientX, clientY }: PointerEvent): Handle {
    const { left, right, top, bottom } = this.#field.getBoundingClientRect();
    return { x: (clientX - left) / Math.max(1, right - left), y: (clientY - top) / Math.max(1, bottom - top) };
  }

  #nearest({ x, y }: Handle): number {
    const distances = this.#editor.color.handles.map((handle) => Math.hypot(handle.x - x, handle.y - y));
    return distances.indexOf(Math.min(...distances));
  }
}
