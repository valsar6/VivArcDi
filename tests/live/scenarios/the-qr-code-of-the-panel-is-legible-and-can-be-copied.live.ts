import type { Driver } from '../../../scripts/live/Driver.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import { onWebPageWithFixture } from './lighthousePanel.js';
import { clickInPanel, pageAction } from './panelActions.js';
import { CONTROLS_PANEL, expectThat, openSiteControls } from './siteControls.js';
import { DARK_THEME, LIGHT_THEME, nextFrames, setTheme, withThemeCatalog } from './vivaldiSkin.js';

const BOX = `${CONTROLS_PANEL} [data-vivarcdi-qr]`;
const COPY = `${BOX} button[data-vivarcdi-qr-copy]`;
const LEAST = 4.5;

interface Code {
  width: number;
  transparent: number;
  contrast: number;
}

const MEASURE = `(() => {
  const image = document.querySelector(${JSON.stringify(`${BOX} img`)});
  const canvas = Object.assign(document.createElement('canvas'), { width: image.naturalWidth, height: image.naturalHeight });
  const context = canvas.getContext('2d', { willReadFrequently: true });
  context.drawImage(image, 0, 0);
  const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const linear = (v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  let low = 1, high = 0, transparent = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 255) { transparent += 1; continue; }
    const light = 0.2126 * linear(data[i]) + 0.7152 * linear(data[i + 1]) + 0.0722 * linear(data[i + 2]);
    low = Math.min(low, light);
    high = Math.max(high, light);
  }
  return { width: image.getBoundingClientRect().width, transparent: transparent / (data.length / 4), contrast: (high + 0.05) / (low + 0.05) };
})()`;

async function check(driver: Driver, theme: string): Promise<void> {
  await setTheme(driver, theme);
  await nextFrames(driver);
  if (!(await driver.exists(BOX))) {
    await openSiteControls(driver);
    await clickInPanel(driver, pageAction('qr'));
  }
  await expectThat(driver, `document.querySelector(${JSON.stringify(`${BOX} img`)})?.naturalWidth > 0`, 'the panel shows no QR code');
  const code = await driver.evaluate<Code>(MEASURE);
  driver.note(`${theme}: QR ${code.width} px wide, contrast ${code.contrast.toFixed(2)}, ${(code.transparent * 100).toFixed(1)}% transparent`);
  if (code.width < 120 || code.contrast < LEAST || code.transparent > 0) {
    throw new Error(`${theme}: the QR code cannot be read for sure: ${JSON.stringify(code)}`);
  }
}

async function copy(driver: Driver): Promise<void> {
  await clickInPanel(driver, COPY);
  await expectThat(driver, `document.querySelector(${JSON.stringify(COPY)})?.textContent === 'Copied'`, 'Copy image did not say Copied');
  await expectThat(driver, `navigator.clipboard.read().then((items) => items.some((item) => item.types.includes('image/png')))`, 'the clipboard holds no PNG after Copy image');
}

const scenario: Scenario = {
  name: 'the QR code of the panel is legible and can be copied',
  spec: '096',
  run: (driver) =>
    onWebPageWithFixture(driver, () =>
      withThemeCatalog(driver, async () => {
        await check(driver, LIGHT_THEME);
        await check(driver, DARK_THEME);
        await copy(driver);
      }),
    ),
};

export default scenario;
