import { quoteForJavaScriptSource } from './JavaScriptSource.js';

/**
 * A probe of the layout around a click that failed, for the diagnostic runs of #519.
 *
 * @param css The selector whose centre was not clickable.
 * @returns JavaScript that reads the window, the field, the toolbars and the popups.
 */
export const diagnosticSource = (css: string): string => `(() => {
  const box = (node) => {
    if (node === null) return null;
    const r = node.getBoundingClientRect();
    return { left: Math.round(r.left), top: Math.round(r.top), right: Math.round(r.right), bottom: Math.round(r.bottom), width: Math.round(r.width), height: Math.round(r.height) };
  };
  const look = (node) => {
    if (node === null) return null;
    const s = getComputedStyle(node);
    const parent = node.offsetParent;
    return { position: s.position, left: s.left, top: s.top, width: s.width, parent: parent ? parent.id || parent.className : '(fixed)' };
  };
  const snap = (node) => node === null ? null : { rect: box(node), look: look(node), inline: node.getAttribute('style') };
  const tabs = document.querySelector('#tabs-container');
  const bar = document.querySelector('#tabs-tabbar-container');
  return {
    inner: [innerWidth, innerHeight],
    client: [document.documentElement.clientWidth, document.documentElement.clientHeight],
    dpr: devicePixelRatio,
    matches: [...document.querySelectorAll(${quoteForJavaScriptSource(css)})].slice(0, 3).map(snap),
    fields: [...document.querySelectorAll('.UrlBar-AddressField')].slice(0, 4).map((node) => ({
      ...snap(node),
      inTabBar: node.closest('.toolbar-tabbar-before, .toolbar-tabbar-after') !== null,
      inMainBar: node.closest('.toolbar-mainbar') !== null,
    })),
    tabBarAddressField: document.querySelector('.toolbar-tabbar-before [data-name="AddressField"], .toolbar-tabbar-after [data-name="AddressField"]') !== null,
    before: snap(document.querySelector('.toolbar-tabbar-before')),
    after: snap(document.querySelector('.toolbar-tabbar-after')),
    tabBar: bar === null ? null : { className: bar.getAttribute('class'), rect: box(bar) },
    tabs: tabs === null ? null : { rect: box(tabs), scrollTop: tabs.scrollTop, scrollLeft: tabs.scrollLeft },
    panel: snap(document.querySelector('[data-vivarcdi-popup="address"]')),
    infoCount: document.querySelectorAll('[data-vivarcdi-address-edit-info]').length,
    siteInfoButton: document.querySelector('.UrlBar-AddressField .SiteInfoButton') !== null,
    openPopups: [...document.querySelectorAll('[data-vivarcdi-popup-state]')].map((node) => node.getAttribute('data-vivarcdi-popup') + ':' + node.getAttribute('data-vivarcdi-popup-state')),
  };
})()`;

export interface CentreFailure {
  label: string;
  hit: string | null;
  point: { x: number; y: number };
  css: string;
  evaluate: (expression: string) => Promise<Record<string, unknown>>;
}

/**
 * The message of a click whose centre was not over its element, with the layout around it.
 *
 * @param failure What was clicked, what was under it, and how to read the page.
 * @returns The failure message, with the diagnostic when it can be read.
 */
export async function centreFailure({ label, hit, point, css, evaluate }: CentreFailure): Promise<string> {
  const detail = await evaluate(diagnosticSource(css)).catch(() => null);
  const told = hit === null ? 'not over an element' : `covered by ${hit}`;
  const where = `${Math.round(point.x)}, ${Math.round(point.y)}`;
  return `The centre of ${label} at ${where} is ${told}${detail === null ? '' : ` | DIAG ${JSON.stringify(detail)}`}`;
}
