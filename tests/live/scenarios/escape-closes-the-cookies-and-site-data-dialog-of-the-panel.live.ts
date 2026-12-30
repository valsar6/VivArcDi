import { execFileSync } from 'node:child_process';
import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { onWebPageWithFixture } from './lighthousePanel.js';
import { clickInPanel } from './panelActions.js';
import { CONTROLS_PANEL, openSiteControls } from './siteControls.js';

const SITE_DATA = `${CONTROLS_PANEL} button[data-vivarcdi-site-data]`;
const WAIT_MS = 5000;
const POLL_MS = 200;
const WINDOW_LINE = /^\s+(0x[0-9a-f]+) (.*?)\s+(\d+)x(\d+)\+/;

/**
 * The visible windows of the X display of the lab, by id: the dialog is a window of Chromium, not an element
 * of window.html.
 */
function windows(): Map<string, string> {
  const tree = execFileSync('xwininfo', ['-root', '-tree'], { encoding: 'utf8' });
  const lines = tree.split('\n').flatMap((line) => {
    const match = WINDOW_LINE.exec(line);
    return match === null ? [] : [match.slice(1) as [string, string, string, string]];
  });
  const large = lines.filter(([id, , width, height]) => Number(width) > 100 && Number(height) > 100 && shown(id));
  return new Map(large.map(([id, name, width, height]) => [id, `${name} ${width}x${height}`]));
}

const shown = (id: string): boolean => execFileSync('xwininfo', ['-id', id], { encoding: 'utf8' }).includes('IsViewable');

async function until(check: () => boolean): Promise<boolean> {
  const deadline = Date.now() + WAIT_MS;
  while (!check()) {
    if (Date.now() > deadline) return false;
    await new Promise((resolve) => setTimeout(resolve, POLL_MS));
  }
  return true;
}

async function check(driver: Driver): Promise<void> {
  await openSiteControls(driver);
  const before = windows();
  const added = (): Array<[string, string]> => [...windows()].filter(([id]) => !before.has(id));
  await clickInPanel(driver, SITE_DATA);
  if (!(await until(() => added().length > 0))) {
    throw new Error(`Cookies and site data opened no window: ${JSON.stringify([...before.values()])}`);
  }
  driver.note(`windows of the dialog: ${JSON.stringify(added())}; panel open: ${await driver.exists(CONTROLS_PANEL)}`);
  execFileSync('xdotool', ['key', 'Escape']);
  if (!(await until(() => added().length === 0))) {
    throw new Error(`a real Escape did not close the site data dialog: ${JSON.stringify(added())}`);
  }
}

/** Needs Linux with `xwininfo` and `xdotool`, as the lab on GitHub has. */
const scenario: Scenario = {
  name: 'escape closes the cookies and site data dialog of the panel',
  spec: '096',
  run: (driver) => onWebPageWithFixture(driver, () => check(driver)),
};

export default scenario;
