import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { FOOTER, onWebPageWithFixture } from './lighthousePanel.js';
import { openSiteControls } from './siteControls.js';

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

const scenario: Scenario = {
  name: 'the lighthouse panel shows still water at its bottom',
  spec: '096',
  run: (driver) =>
    onWebPageWithFixture(driver, async () => {
      await openSiteControls(driver);
      await driver.waitForElement(`${FOOTER} button`);
      const problems = await driver.evaluate<string[]>(READ);
      if (problems.length > 0) {
        throw new Error(problems.join('; '));
      }
    }),
};

export default scenario;
