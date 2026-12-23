import type { Driver } from '../../../scripts/live/Driver.js';

const LOG = 'window.__vivarcdiGestureLog';
const EVENTS = ['mousemove', 'mousedown', 'mouseup', 'click'];
const MARKS = '[data-vivarcdi-tile], [data-vivarcdi-wave-row]';

/**
 * Diagnostics of issue 665: keeps the mouse events that reach window.html and, for each gesture, the rects
 * of its targets and the element at the press point, and adds them to the error of a failed check.
 */
export class GestureLog {
  #driver: Driver;

  /**
   * @param driver The lab driver.
   */
  constructor(driver: Driver) {
    this.#driver = driver;
  }

  /**
   * Call it right before a gesture.
   *
   * @param label Name of the gesture.
   * @param targets CSS selectors of its targets; the press happens at the centre of the first.
   */
  public async before(label: string, ...targets: string[]): Promise<void> {
    await this.#driver.evaluate(`(() => {
      if (!${LOG}) {
        const entries = [];
        const nameOf = (element) => {
          if (!(element instanceof Element)) return null;
          const mark = element.closest(${JSON.stringify(MARKS)});
          if (!mark) return element.tagName;
          const tile = mark.getAttribute('data-vivarcdi-tile');
          return tile === null ? 'wave-row=' + mark.getAttribute('data-vivarcdi-wave-row') : 'tile=' + tile;
        };
        const listener = (event) => entries.push({ type: event.type, time: Math.round(event.timeStamp), x: event.clientX, y: event.clientY, buttons: event.buttons, target: nameOf(event.target) });
        for (const type of ${JSON.stringify(EVENTS)}) addEventListener(type, listener, true);
        ${LOG} = { entries, listener, nameOf };
      }
      const rects = ${JSON.stringify(targets)}.map((css) => {
        const box = document.querySelector(css)?.getBoundingClientRect();
        return { css, rect: box ? [box.x, box.y, box.width, box.height] : null };
      });
      const [x, y, width, height] = rects[0]?.rect ?? [];
      const press = x === undefined ? null : { x: x + width / 2, y: y + height / 2 };
      const atPress = press === null ? null : ${LOG}.nameOf(document.elementFromPoint(press.x, press.y));
      ${LOG}.entries.push({ type: 'gesture', label: ${JSON.stringify(label)}, time: Math.round(performance.now()), rects, press, elementAtPress: atPress });
    })()`);
  }

  /**
   * Runs the gestures and their waits, then removes the listeners.
   *
   * @param body What to run.
   * @throws {Error} The error of the body with the log appended.
   */
  public async explain(body: () => Promise<void>): Promise<void> {
    try {
      await body();
    } catch (error) {
      const log = await this.#driver.evaluate<string>(`JSON.stringify(${LOG}?.entries ?? [])`)
        .catch((failure: unknown) => `not read: ${String(failure)}`);
      throw new Error(`${error instanceof Error ? error.message : String(error)}; gestures: ${log}`, { cause: error });
    } finally {
      await this.#driver.evaluate(`(() => {
        for (const type of ${JSON.stringify(EVENTS)}) removeEventListener(type, ${LOG}?.listener, true);
        delete ${LOG};
      })()`).catch(() => undefined);
    }
  }
}
