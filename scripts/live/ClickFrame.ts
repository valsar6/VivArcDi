import type { Point } from './Driver.js';
import { quoteForJavaScriptSource } from './JavaScriptSource.js';

export interface ClickRead { box: string | null; point: Point | null; hit: string | null; inside: boolean }
export interface ClickFrame { first: ClickRead; second: ClickRead }
export const clickFrameSource = (css: string, text: string): string => `(async () => {
  const describe = (element) => {
    if (element === null) return null;
    const classes = [...element.classList].map((name) => '.' + name).join('');
    return element.tagName.toLowerCase() + (element.id ? '#' + element.id : '') + classes;
  };
  const read = () => {
    const element = [...document.querySelectorAll(${quoteForJavaScriptSource(css)})]
      .find((candidate) => candidate.textContent.includes(${quoteForJavaScriptSource(text)})) ?? null;
    if (element === null) {
      const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
      return { box: null, point: null, hit: describe(hit), inside: false };
    }
    const rect = element.getBoundingClientRect();
    const point = { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    const hit = document.elementFromPoint(point.x, point.y);
    return { box: [rect.x, rect.y, rect.width, rect.height].join(','), point, hit: describe(hit), inside: hit !== null && element.contains(hit) };
  };
  const first = read();
  await new Promise((resolve) => requestAnimationFrame(resolve));
  return { first, second: read() };
})()`;
