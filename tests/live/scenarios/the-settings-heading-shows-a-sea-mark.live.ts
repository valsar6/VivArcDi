import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { closeSettingsTabs, pressSettingsShortcut, readSettingsPage, waitForSettingsContent, waitForSettingsTab } from './settingsPage.js';

const HEADING_CODE = `(() => {
  const mark = document.querySelector('#settings-heading [data-vivarcdi-chart-mark="lighthouse"]');
  const box = mark?.getBoundingClientRect();
  return { width: box?.width ?? 0, height: box?.height ?? 0, hidden: mark?.getAttribute('aria-hidden') ?? '' };
})()`;

interface Mark {
  width: number;
  height: number;
  hidden: string;
}

const scenario: Scenario = {
  name: 'the settings heading shows a sea mark',
  spec: '121',
  run: async (driver) => {
    try {
      await pressSettingsShortcut(driver);
      const tab = await waitForSettingsTab(driver);
      await waitForSettingsContent(driver, tab);
      const mark = await readSettingsPage<Mark>(driver, tab, HEADING_CODE);
      if (mark === null || mark.width <= 0 || mark.height <= 0 || mark.hidden !== 'true') {
        throw new Error(`the heading of Settings shows no hidden lighthouse: ${JSON.stringify(mark)}`);
      }
    } finally {
      await closeSettingsTabs(driver);
    }
  },
};

export default scenario;
