import { FrameTask } from "../../core/support/FrameTask.js";
import { Palettes } from "../../shared/look/Palettes.js";
import { FULL, MAX_HANDLES } from "../../shared/look/SpaceColor.js";
import { SpacePresets } from "./SpacePresets.js";
const NEW_HANDLE_PLACES = [
  { x: 0.5, y: 0.5 },
  { x: 0.25, y: 0.5 },
  { x: 0.75, y: 0.5 }
];
const CLOSE = 0.12;
const within = (value, top) => Math.min(top, Math.max(0, value));
const distance = (one, other) => Math.hypot(one.x - other.x, one.y - other.y);
class ThemeEditor {
  #parts;
  #color;
  #colored;
  #unsaved = false;
  #frame;
  #render = () => void 0;
  /**
   * The color of a workspace while its panel is open. A drag shows each color at most once per
   * frame and is stored when it ends; every other choice is stored at once.
   *
   * @param parts What it edits and where it shows and keeps it.
   */
  constructor(parts) {
    this.#parts = parts;
    const stored = parts.store.get(parts.workspace);
    this.#color = stored ?? ThemeEditor.#startFrom(parts.look);
    this.#colored = stored !== void 0;
    this.#frame = new FrameTask(() => {
      parts.preview(this.#color);
      this.#render();
    }, parts.timing);
  }
  /**
   * @returns The color as edited so far.
   */
  get color() {
    return this.#color;
  }
  /**
   * @returns Whether the workspace has a color of its own, which can be reset.
   */
  get colored() {
    return this.#colored || this.#unsaved;
  }
  /**
   * @param render Called after each change that is on screen.
   */
  follow(render) {
    this.#render = render;
  }
  /**
   * Moves a handle without storing it; a palette is no longer kept as it was.
   *
   * @param index The handle.
   * @param to Its new position, kept inside the area.
   */
  move(index, to) {
    const place = { x: within(to.x, 1), y: within(to.y, 1) };
    this.#edit({ handles: this.#color.handles.map((handle, position) => position === index ? place : handle) });
  }
  /**
   * Moves a slider without storing it. The grain leaves a palette as it is; the intensity does not.
   *
   * @param slider Which one.
   * @param value From 0 to 100.
   */
  slide(slider, value) {
    const amount = within(value, FULL);
    this.#edit(slider === "grain" ? { grain: amount, ...this.#preset() } : { intensity: amount });
  }
  /**
   * Stores the color when it changed since the last time.
   */
  commit() {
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
  setScheme(scheme) {
    this.#choose({ scheme });
  }
  /**
   * @param preset The swatch to take the colors of.
   */
  apply(preset) {
    const { handles, preset: name } = SpacePresets.apply(this.#color, preset);
    this.#choose({ handles, ...name === void 0 ? {} : { preset: name } });
  }
  /**
   * Adds a color at the middle of the area, away from the others; does nothing with three.
   */
  add() {
    const { handles } = this.#color;
    if (handles.length < MAX_HANDLES) {
      const free = NEW_HANDLE_PLACES.find((place) => handles.every((handle) => distance(handle, place) > CLOSE));
      this.#choose({ handles: [...handles, free ?? { x: 0.5, y: 0.5 }] });
    }
  }
  /**
   * Removes the last color; does nothing with one.
   */
  remove() {
    const { handles } = this.#color;
    if (handles.length > 1) {
      this.#choose({ handles: handles.slice(0, -1) });
    }
  }
  /**
   * Removes the color of the workspace, which shows the look again.
   */
  reset() {
    this.#frame.cancel();
    this.#unsaved = false;
    this.#colored = false;
    this.#color = ThemeEditor.#startFrom(this.#parts.look);
    void this.#parts.store.clear(this.#parts.workspace);
    this.#render();
  }
  #choose(change) {
    this.#change(change);
    this.commit();
  }
  #edit(change) {
    this.#change(change);
    this.#frame.request();
  }
  #change(change) {
    const { v, scheme, handles, intensity, grain } = this.#color;
    this.#color = { v, scheme, handles, intensity, grain, ...change };
    this.#unsaved = true;
  }
  #preset() {
    return this.#color.preset === void 0 ? {} : { preset: this.#color.preset };
  }
  static #startFrom(look) {
    const known = Palettes.all.some(({ name }) => name === look.name);
    const start = known ? look : Palettes.byName(Palettes.defaultName);
    return { v: 1, scheme: "auto", handles: SpacePresets.handlesOf(start), intensity: FULL, grain: 0, ...known ? { preset: look.name } : {} };
  }
}
export {
  ThemeEditor
};
