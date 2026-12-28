import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { readSeaMark, seaMarkProblems } from './seaMarks.js';

const ARCHIVE_KEY = 'vivarcdi.archive';
const ARCHIVE = '[data-vivarcdi-archive]';
const EMPTY = `${ARCHIVE} .vivarcdi-archive-empty`;
const FOOTER_BUTTON = '[data-vivarcdi-archive-footer] button';
const LIBRARY_BUTTON = 'button[data-vivarcdi-library]';
const LIBRARY_ARCHIVE = '[data-vivarcdi-bottom-menu="library"] button[data-vivarcdi-menu-item="archive"]';
const WAIT_MS = 15_000;

async function openArchive(driver: Driver): Promise<void> {
  if (await driver.exists(LIBRARY_BUTTON)) {
    await driver.click(LIBRARY_BUTTON);
    await driver.waitForElement(LIBRARY_ARCHIVE);
    await driver.click(LIBRARY_ARCHIVE);
  } else {
    await driver.waitForElement(FOOTER_BUTTON);
    await driver.click(FOOTER_BUTTON);
  }
  await driver.waitForElement(EMPTY);
}

async function closeArchive(driver: Driver): Promise<void> {
  if (await driver.exists(ARCHIVE)) {
    await driver.press('Escape');
    await driver.waitFor(`document.querySelector(${quoteForJavaScriptSource(ARCHIVE)}) === null`, WAIT_MS);
  }
}

async function restoreArchive(driver: Driver, saved: Record<string, unknown>): Promise<void> {
  if (ARCHIVE_KEY in saved) {
    await driver.evaluate(`chrome.storage.local.set({ [${quoteForJavaScriptSource(ARCHIVE_KEY)}]: ${JSON.stringify(saved[ARCHIVE_KEY])} })`);
  } else {
    await driver.evaluate(`chrome.storage.local.remove(${quoteForJavaScriptSource(ARCHIVE_KEY)})`);
  }
}

const scenario: Scenario = {
  name: 'the empty archive shows a buoy above its text',
  spec: '121',
  run: async (driver) => {
    const saved = await driver.evaluate<Record<string, unknown>>(`chrome.storage.local.get(${quoteForJavaScriptSource(ARCHIVE_KEY)})`);
    try {
      await driver.evaluate(`chrome.storage.local.set({ [${quoteForJavaScriptSource(ARCHIVE_KEY)}]: '[]' })`);
      await openArchive(driver);
      const problems = seaMarkProblems('buoy', await readSeaMark(driver, EMPTY));
      if (problems.length > 0) {
        throw new Error(`the empty archive: ${problems.join('; ')}`);
      }
    } finally {
      await closeArchive(driver).catch(() => undefined);
      await restoreArchive(driver, saved);
    }
  },
};

export default scenario;
