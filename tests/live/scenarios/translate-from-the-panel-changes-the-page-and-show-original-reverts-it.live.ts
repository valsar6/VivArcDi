import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { withAddressInTabBar } from './addressActions.js';
import { clickInPanel, expectClosed, pageAction } from './panelActions.js';
import { closeSiteControls, expectThat, openSiteControls } from './siteControls.js';
import { openTranslatePage, startTranslatePage, TRANSLATE_PATH, TRANSLATE_POPUP } from './translatePage.js';

const GERMAN = 'Der Himmel ist grau';
const CONFIRM = `${TRANSLATE_POPUP} [data-vivarcdi-lab-confirm]`;
const SERVICE_WAIT_MS = 20_000;

const text = (driver: Driver): Promise<string> => driver.evaluateInTab<string>(TRANSLATE_PATH, 'document.body.innerText');

async function waitForText(driver: Driver, german: boolean): Promise<void> {
  const deadline = Date.now() + SERVICE_WAIT_MS;
  while ((await text(driver)).includes(GERMAN) !== german) {
    if (Date.now() > deadline) {
      throw new Error(`the page is ${german ? 'not back in' : 'still in'} German: ${(await text(driver)).slice(0, 120)}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
}

async function confirm(driver: Driver): Promise<void> {
  const buttons = await driver.evaluate<string[]>(`(() => {
    const all = [...document.querySelectorAll(${JSON.stringify(`${TRANSLATE_POPUP} button, ${TRANSLATE_POPUP} input[type="button"], ${TRANSLATE_POPUP} input[type="submit"]`)})];
    const named = all.map((button) => (button.textContent || button.value || '').trim());
    all[named.findIndex((name) => /^translate( page)?$/i.test(name))]?.setAttribute('data-vivarcdi-lab-confirm', '');
    return named;
  })()`);
  driver.note(`buttons of the translate dialog: ${JSON.stringify(buttons)}`);
  await driver.click(CONFIRM);
}

const scenario: Scenario = {
  name: 'translate from the panel changes the page and show original reverts it',
  spec: '096',
  run: async (driver) => {
    const page = await startTranslatePage();
    try {
      await withAddressInTabBar(driver, async () => {
        await openTranslatePage(driver, page.url);
        try {
          await openSiteControls(driver);
          await clickInPanel(driver, pageAction('translate'));
          await expectClosed(driver, 'the panel stays open over the translate dialog');
          await driver.waitForElement(TRANSLATE_POPUP);
          await confirm(driver);
          await waitForText(driver, false);
          await driver.press('Escape');
          await openSiteControls(driver);
          await expectThat(driver, `document.querySelector(${JSON.stringify(pageAction('translate'))})?.getAttribute('aria-label') === 'Show original'`, 'the panel does not offer Show original on a translated page');
          await clickInPanel(driver, pageAction('translate'));
          await waitForText(driver, true);
        } finally {
          await closeSiteControls(driver);
        }
      });
    } finally {
      await page.close();
    }
  },
};

export default scenario;
