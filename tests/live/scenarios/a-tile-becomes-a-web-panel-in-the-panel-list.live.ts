import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import { SETTLE_MS } from './column.js';

const ADDRESS = 'https://example.com/';
const WAIT_MS = 10_000;
const FORM = '.CustomizePanelPopup';
const FORM_CLOSE = `${FORM} button.close`;

const press = (selector: string): string => `(() => {
  const element = document.querySelector(${quoteForJavaScriptSource(selector)});
  const { x, y, width, height } = element.getBoundingClientRect();
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'click']) {
    const Kind = type.startsWith('pointer') ? PointerEvent : MouseEvent;
    element.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, view: window, button: 0, buttons: type.endsWith('down') ? 1 : 0, clientX: x + width / 2, clientY: y + height / 2 }));
  }
})()`;

async function closeForm(driver: Driver): Promise<void> {
  if (await driver.exists(FORM)) {
    await driver.evaluate(press(FORM_CLOSE));
    await driver.waitFor(`!document.querySelector(${quoteForJavaScriptSource(FORM)})`, WAIT_MS);
  }
}

async function addPanel(driver: Driver): Promise<void> {
  await driver.waitForElement(driver.selector('panelAddressField'));
  await driver.evaluate(`(() => {
    const field = document.querySelector(${quoteForJavaScriptSource(driver.selector('panelAddressField'))});
    Reflect.set(Object.getPrototypeOf(field), 'value', ${quoteForJavaScriptSource(ADDRESS)}, field);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  })()`);
  await driver.evaluate(press(driver.selector('panelAddSubmit')));
}

const scenario: Scenario = {
  name: 'a tile becomes a web panel in the panel list',
  spec: '055',
  run: async (driver) => {
    await new Promise((resolve) => setTimeout(resolve, SETTLE_MS));
    const buttons = driver.selector('webPanelButton');
    const count = `document.querySelectorAll(${quoteForJavaScriptSource(buttons)}).length`;
    const before = await driver.evaluate<number>(count);
    await driver.evaluate(press(driver.selector('panelAddButton')));
    try {
      await addPanel(driver);
      await driver.waitFor(`${count} === ${before + 1}`, WAIT_MS);
      const listed = await driver.evaluate<boolean>(`new Promise((resolve) => vivaldi.prefs.get('vivaldi.panels.web.elements', (result) => resolve(result.value.some((panel) => panel.url === ${quoteForJavaScriptSource(ADDRESS)}))))`);
      if (!listed) {
        throw new Error(`the panel of ${ADDRESS} is in the bar but not in vivaldi.panels.web.elements`);
      }
    } finally {
      await closeForm(driver);
    }
  },
};

export default scenario;
