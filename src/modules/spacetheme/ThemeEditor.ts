import { FrameTask } from '../../core/support/FrameTask.js';
import type { FrameTiming } from '../../core/support/FrameTask.js';
import type { Palette } from '../../shared/look/Palettes.js';
import { Palettes } from '../../shared/look/Palettes.js';
import { FULL, MAX_HANDLES } from '../../shared/look/SpaceColor.js';
import type { Handle, Scheme, SpaceColor } from '../../shared/look/SpaceColor.js';
import type { SpaceColorStore } from '../../shared/look/SpaceColorStore.js';
import { SpacePresets } from './SpacePresets.js';
import type { Preset } from './SpacePresets.js';

export interface EditorParts {
  /** The workspace whose color is edited, or null for the area outside any workspace. */
  workspace: string | null;
  store: Pick<SpaceColorStore, 'get' | 'set' | 'clear'>;
  /** The palette of the look, where a workspace with no color starts. */
  look: Palette;
  /** Shows a color that is not stored yet, at most once per frame. */
  preview: (color: SpaceColor) => void;
  timing?: FrameTiming;
}

export type Slider = 'intensity' | 'grain';

const NEW_HANDLE_PLACES: readonly Handle[] = [
  { x: 0.5, y: 0.5 },
  { x: 0.25, y: 0.5 },
  { x: 0.75, y: 0.5 },
];
const CLOSE = 0.12;

const within = (value: number, top: number): number => Math.min(top, Math.max(0, value));

const distance = (one: Handle, other: Handle): number => Math.hypot(one.x - other.x, one.y - other.y);

export class ThemeEditor {
  #parts: EditorParts;
  #color: SpaceColor;
  #colored: boolean;
  #unsaved = false;
  #frame: FrameTask;
  #render: () => void = () => undefined;

  /**
   * The color of a workspace while its panel is open. A drag shows each color at most once per
   * frame and is stored when it ends; every other choice is stored at once.
   *
   * @param parts What it edits and where it shows and keeps it.
   */
  constructor(parts: EditorParts) {
    this.#parts = parts;
    const stored = parts.store.get(parts.workspace);
    this.#color = stored ?? ThemeEditor.#startFrom(parts.look);
    this.#colored = stored !== undefined;
    this.#frame = new FrameTask(() => {
      parts.preview(this.#color);
      this.#render();
    }, parts.timing);
  }

  /**
   * @returns The color as edited so far.
   */
  public get color(): SpaceColor {
    return this.#color;
  }

  /**
   * @returns Whether the workspace has a color of its own, which can be reset.
   */
  public get colored(): boolean {
    return this.#colored || this.#unsaved;
  }

  /**
   * @param render Called after each change that is on screen.
   */
  public follow(render: () => void): void {
    this.#render = render;
  }

  /**
   * Moves a handle without storing it; a palette is no longer kept as it was.
   *
   * @param index The handle.
   * @param to Its new position, kept inside the area.
   */
  public move(index: number, to: Handle): void {
    const place = { x: within(to.x, 1), y: within(to.y, 1) };
    this.#edit({ handles: this.#color.handles.map((handle, position) => (position === index ? place : handle)) });
  }

  /**
   * Moves a slider without storing it. The grain leaves a palette as it is; the intensity does not.
   *
   * @param slider Which one.
   * @param value From 0 to 100.
   */
  public slide(slider: Slider, value: number): void {
    const amount = within(value, FULL);
    this.#edit(slider === 'grain' ? { grain: amount, ...this.#preset() } : { intensity: amount });
  }

  /**
   * Stores the color when it changed since the last time.
   */
  public commit(): void {
    this.#frame.cancel();
    if (this.#unsaved) {
      this.#unsaved = false;
      this.#colored = true;
      void this.#parts.store.set(this.#parts.workspace, this.#color);
      this.#render();
    }
  }

  /**
   * @param scheme Follow the theme in use, or always light or dark.
   */
  public setScheme(scheme: Scheme): void {
    this.#choose({ scheme });
  }

  /**
   * @param preset The swatch to take the colors of.
   */
  public apply(preset: Preset): void {
    const { handles, preset: name } = SpacePresets.apply(this.#color, preset);
    this.#choose({ handles, ...(name === undefined ? {} : { preset: name }) });
  }

  /**
   * Adds a color at the middle of the area, away from the others; does nothing with three.
   */
  public add(): void {
    const { handles } = this.#color;
    if (handles.length < MAX_HANDLES) {
      const free = NEW_HANDLE_PLACES.find((place) => handles.every((handle) => distance(handle, place) > CLOSE));
      this.#choose({ handles: [...handles, free ?? { x: 0.5, y: 0.5 }] });
    }
  }

  /**
   * Removes the last color; does nothing with one.
   */
  public remove(): void {
    const { handles } = this.#color;
    if (handles.length > 1) {
      this.#choose({ handles: handles.slice(0, -1) });
    }
  }

  /**
   * Removes the color of the workspace, which shows the look again.
   */
  public reset(): void {
    this.#frame.cancel();
    this.#unsaved = false;
    this.#colored = false;
    this.#color = ThemeEditor.#startFrom(this.#parts.look);
    void this.#parts.store.clear(this.#parts.workspace);
    this.#render();
  }

  #choose(change: Partial<SpaceColor>): void {
    this.#change(change);
    this.commit();
  }

  #edit(change: Partial<SpaceColor>): void {
    this.#change(change);
    this.#frame.request();
  }

  #change(change: Partial<SpaceColor>): void {
    const { v, scheme, handles, intensity, grain } = this.#color;
    this.#color = { v, scheme, handles, intensity, grain, ...change };
    this.#unsaved = true;
  }

  #preset(): Partial<SpaceColor> {
    return this.#color.preset === undefined ? {} : { preset: this.#color.preset };
  }

  static #startFrom(look: Palette): SpaceColor {
    const known = Palettes.all.some(({ name }) => name === look.name);
    const start = known ? look : Palettes.byName(Palettes.defaultName);
    return { v: 1, scheme: 'auto', handles: SpacePresets.handlesOf(start), intensity: FULL, grain: 0, ...(known ? { preset: look.name } : {}) };
  }
}
