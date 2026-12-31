import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { FOOTER, onWebPageWithFixture } from './lighthousePanel.js';
import { openSiteControls } from './siteControls.js';
import {
  closeSiteDataDialog,
  openSiteDataDialog,
  showsOwnSiteDataDialog,
  SITE_DATA_DIALOG,
} from './siteDataDialog.js';

const READ = `(() => {
  const footer = document.querySelector(${JSON.stringify(FOOTER)});
  const problems = [];
  for (const layer of ['::before', '::after']) {
    const style = getComputedStyle(footer, layer);
    if (style.content === 'none' || !style.maskImage.includes('svg')) problems.push('the footer has no water layer ' + layer);
    if (style.pointerEvents !== 'none') problems.push('the water layer ' + layer + ' takes the pointer');
    if (style.animationName !== 'none' || parseFloat(style.transitionDuration) > 0) problems.push('the water layer ' + layer + ' moves');
  }
  footer.scrollIntoView({ block: 'end' });
  for (const button of footer.querySelectorAll('button')) {
    const box = button.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (hit === null || !button.contains(hit)) problems.push('a footer button is covered: ' + button.textContent.trim());
  }
  return problems;
})()`;

const READ_DIALOG = `(() => {
  const dialog = document.querySelector(${JSON.stringify(SITE_DATA_DIALOG)});
  if (dialog === null) return ['the site data dialog is not open'];
  const problems = [];
  for (const layer of ['::before', '::after']) {
    const style = getComputedStyle(dialog, layer);
    if (style.content === 'none' || !style.maskImage.includes('svg')) problems.push('the dialog has no water layer ' + layer);
    if (style.pointerEvents !== 'none') problems.push('the dialog water layer ' + layer + ' takes the pointer');
    if (style.animationName !== 'none' || parseFloat(style.transitionDuration) > 0) problems.push('the dialog water layer ' + layer + ' moves');
    if (parseFloat(style.height) !== 24 || style.bottom !== '0px') problems.push('the dialog water layer ' + layer + ' is not 24 px at the bottom');
  }
  for (const button of dialog.querySelectorAll('button')) {
    const box = button.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    if (hit === null || !button.contains(hit)) problems.push('a dialog button is covered: ' + button.getAttribute('aria-label'));
  }
  return problems;
})()`;

const scenario: Scenario = {
  name: 'the lighthouse panel shows still water at its bottom',
  spec: '096',
  run: (driver) =>
    onWebPageWithFixture(driver, async () => {
      await openSiteControls(driver);
      await driver.waitForElement(`${FOOTER} button`);
      const problems = await driver.evaluate<string[]>(READ);
      if (await showsOwnSiteDataDialog(driver)) {
        await openSiteDataDialog(driver);
        problems.push(...(await driver.evaluate<string[]>(READ_DIALOG)));
        await closeSiteDataDialog(driver);
      }
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    }),
};

export default scenario;
