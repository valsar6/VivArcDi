import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { settlePage, withSettingsPage } from './settingsColors.js';
import { openSettingsSection, SETTINGS_PATH, waitForSettingsTab } from './settingsPage.js';

const WIDTHS = [480, 900, 1400];
const SECTIONS = ['themes', 'features', 'import-from-arc', 'troubleshooting'];
const WAIT_MS = 10_000;

async function setWidth(driver: Driver, width: number): Promise<void> {
  const { id } = await waitForSettingsTab(driver);
  const webview = quoteForJavaScriptSource(`${driver.selector('tabWebview')}[tab_id="${id}"]`);
  await driver.evaluate(`(() => {
    const { style } = document.querySelector(${webview});
    ['width', 'min-width', 'max-width'].forEach((name) => style.setProperty(name, '${width}px', 'important'));
    style.setProperty('flex', 'none', 'important');
  })()`);
  const seen = await driver.evaluateInTab<number>(SETTINGS_PATH, `(async () => {
    for (const end = Date.now() + ${WAIT_MS}; Date.now() < end && innerWidth !== ${width}; await new Promise((resolve) => setTimeout(resolve, 50)));
    return innerWidth;
  })()`);
  if (seen !== width) {
    throw new Error(`the settings page is ${seen} px wide, not ${width} px`);
  }
}

const PROBLEMS = `(() => {
  const problems = [];
  const shown = (element) => element.checkVisibility() && element.getBoundingClientRect().width > 1;
  const name = (element) => (element.id || element.textContent.trim().slice(0, 30) || element.tagName);
  const main = document.getElementById('settings-main');
  for (const [what, element] of [['page', document.documentElement], ['body', document.body], ['panel', main]]) {
    if (element.scrollWidth > element.clientWidth) problems.push('the ' + what + ' scrolls sideways: ' + element.scrollWidth + ' px in ' + element.clientWidth + ' px');
  }
  const apart = (elements) => {
    const boxes = elements.filter(shown).map((element) => ({ name: name(element), box: element.getBoundingClientRect() }));
    for (const [index, { name: first, box }] of boxes.entries()) {
      if (box.left < 0 || box.right > innerWidth + 0.5) problems.push(first + ' leaves the page');
      for (const { name: second, box: other } of boxes.slice(index + 1)) {
        const wide = Math.min(box.right, other.right) - Math.max(box.left, other.left);
        const high = Math.min(box.bottom, other.bottom) - Math.max(box.top, other.top);
        if (wide > 0.5 && high > 0.5) problems.push(first + ' overlaps ' + second);
      }
    }
    return boxes.length;
  };
  const cards = apart([...document.querySelectorAll('[data-vivarcdi-card]')]);
  apart([...document.querySelectorAll('[data-vivarcdi-row]')]);
  apart([...document.getElementById('settings-header').children]);
  apart([...document.querySelectorAll('#settings-main section:not([hidden])')]);
  return { cards, problems };
})()`;

const scenario: Scenario = {
  name: 'the settings page fits its width',
  spec: '124',
  run: (driver) =>
    withSettingsPage(driver, async () => {
      const problems: string[] = [];
      for (const width of WIDTHS) {
        await setWidth(driver, width);
        for (const section of SECTIONS) {
          await openSettingsSection(driver, section);
          await settlePage(driver);
          const found = await driver.evaluateInTab<{ cards: number; problems: string[] }>(SETTINGS_PATH, PROBLEMS);
          if (section === 'themes' && found.cards === 0) {
            found.problems.push('the page shows no card to measure');
          }
          problems.push(...found.problems.map((problem) => `${width} px, ${section}: ${problem}`));
        }
      }
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    }),
};

export default scenario;
