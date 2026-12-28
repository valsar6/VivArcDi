import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';

export interface SeaMarkReading {
  container: boolean;
  mark: string;
  width: number;
  height: number;
  hidden: string;
  markBottom: number;
  textTop: number;
  text: boolean;
}

/**
 * @param container Selector of the empty state of a quiet moment.
 * @returns An expression that reads its sea mark and the text of the empty state.
 */
export function seaMarkExpression(container: string): string {
  return `(() => {
    const empty = document.querySelector(${quoteForJavaScriptSource(container)});
    if (empty === null) {
      return { container: false, mark: '', width: 0, height: 0, hidden: '', markBottom: 0, textTop: 0, text: false };
    }
    const mark = empty.querySelector('[data-vivarcdi-chart-mark]');
    const text = [...empty.children].find((child) => child.tagName.toLowerCase() !== 'svg' && (child.textContent ?? '').trim() !== '');
    const markBox = mark === null ? null : mark.getBoundingClientRect();
    const textBox = text === undefined ? null : text.getBoundingClientRect();
    return {
      container: true,
      mark: mark?.getAttribute('data-vivarcdi-chart-mark') ?? '',
      width: markBox?.width ?? 0,
      height: markBox?.height ?? 0,
      hidden: mark?.getAttribute('aria-hidden') ?? '',
      markBottom: markBox?.bottom ?? 0,
      textTop: textBox?.top ?? 0,
      text: text !== undefined,
    };
  })()`;
}

/**
 * @param driver The lab driver.
 * @param container Selector of the empty state of a quiet moment.
 * @returns What the empty state shows.
 */
export function readSeaMark(driver: Driver, container: string): Promise<SeaMarkReading> {
  return driver.evaluate<SeaMarkReading>(seaMarkExpression(container));
}

/**
 * @param mark The expected chart mark, such as `buoy`.
 * @param reading What the empty state shows.
 * @returns What is wrong, empty when the mark is drawn, hidden and fully above the text.
 */
export function seaMarkProblems(mark: string, reading: SeaMarkReading): string[] {
  if (!reading.container) {
    return ['the empty state is not on screen'];
  }
  return [
    ...(reading.mark === mark ? [] : [`the mark is ${JSON.stringify(reading.mark)}, expected ${mark}`]),
    ...(reading.width > 0 && reading.height > 0 ? [] : [`the mark has a box of ${Math.round(reading.width)} x ${Math.round(reading.height)}`]),
    ...(reading.hidden === 'true' ? [] : [`the mark has aria-hidden ${JSON.stringify(reading.hidden)}`]),
    ...(reading.text ? [] : ['the empty state shows no text']),
    ...(reading.markBottom <= reading.textTop
      ? []
      : [`the mark ends at ${Math.round(reading.markBottom)} px, below the top of the text at ${Math.round(reading.textTop)} px`]),
  ];
}
