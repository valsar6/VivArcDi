import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { closePanel } from './addressEdit.js';
import { inPlacement } from './addressPopups.js';
import { openSiteInfo } from './siteInfo.js';

const FIELD = '.toolbar-tabbar-before [data-name="AddressField"]';
const PANEL = '[data-vivarcdi-popup="address"]';
const INFO = '[data-vivarcdi-address-edit-info]';
const MAX_CHAIN = 20;
const SEQUENCE = [
  'address field of the tab bar on the right',
  'open the address panel with a click on the address field',
  'click the info icon of the address panel',
].join(' > ');

function probeSource(driver: Driver): string {
  return `(() => {
    const rectOf = (element) => {
      if (!element) return null;
      const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
      return { left, top, right, bottom, width, height };
    };
    const factsOf = (element) => {
      if (!element) return null;
      const style = getComputedStyle(element);
      return {
        tag: element.tagName.toLowerCase(),
        id: element.id || null,
        className: element.getAttribute('class'),
        position: style.position,
        left: style.left,
        top: style.top,
        width: style.width,
        transform: style.transform,
        filter: style.filter,
        contain: style.contain,
        perspective: style.perspective,
        willChange: style.willChange,
        rect: rectOf(element),
      };
    };
    const chain = (element) => {
      const nodes = [];
      let node = element ? element.offsetParent : null;
      while (node && nodes.length < ${MAX_CHAIN}) {
        nodes.push(factsOf(node));
        node = node.offsetParent;
      }
      return nodes;
    };
    const field = document.querySelector(${quoteForJavaScriptSource(FIELD)});
    const info = document.querySelector(${quoteForJavaScriptSource(INFO)});
    const icon = rectOf(info);
    const point = icon ? { x: Math.round(icon.left + icon.width / 2), y: Math.round(icon.top + icon.height / 2) } : null;
    const hit = point ? document.elementFromPoint(point.x, point.y) : null;
    return {
      sequence: ${JSON.stringify(SEQUENCE)},
      innerWidth: window.innerWidth,
      clientWidth: document.documentElement.clientWidth,
      fieldInlineStyle: field ? field.getAttribute('style') : null,
      fieldComputed: factsOf(field),
      offsetParentChain: chain(field),
      toolbar: rectOf(document.querySelector(${quoteForJavaScriptSource(driver.selector('addressToolbar'))})),
      panel: rectOf(document.querySelector(${quoteForJavaScriptSource(PANEL)})),
      infoIcon: icon,
      infoPoint: point,
      infoHit: hit ? hit.tagName.toLowerCase() + (hit.id ? '#' + hit.id : '') + (hit.closest(${quoteForJavaScriptSource(INFO)}) ? ' (info)' : '') : null,
    };
  })()`;
}

const scenario: Scenario = {
  name: 'probe 519 capture',
  spec: '519',
  run: async (driver) => {
    await withAddressInTabBar(driver, async () => {
      await inPlacement(driver, 'right', async () => {
        let failure = '';
        try {
          await openSiteInfo(driver);
        } catch (error) {
          failure = error instanceof Error ? error.message : String(error);
        }
        const facts = await driver.evaluate<unknown>(probeSource(driver));
        console.log(`PROBE519 ${JSON.stringify(facts)}`);
        await closePanel(driver).catch(() => undefined);
        throw new Error(`the info icon could not be clicked with the bar on the right${failure === '' ? '' : `: ${failure}`}`);
      });
    });
  },
};

export default scenario;
