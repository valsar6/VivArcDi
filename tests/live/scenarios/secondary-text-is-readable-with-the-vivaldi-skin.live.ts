import type { Driver } from '../../../scripts/live/Driver.js';
import { quoteForJavaScriptSource } from '../../../scripts/live/JavaScriptSource.js';
import type { Scenario } from '../../../scripts/live/scenarios/ScenarioCatalog.js';
import type { Rgba, SkinReading } from './vivaldiSkin.js';
import { channelsOf, contrast, DARK_THEME, hex, LIGHT_THEME, MIN_CONTRAST, MUTED_SHARE, opaque, overBackground, parseComputed, skinExpression, storedSkinText, VIVALDI_SKIN, waitForPalette, withStoredSkin, withTheme } from './vivaldiSkin.js';

const HEADER = '[data-vivarcdi-space-header]';
const NEW_TAB_ROW = '[data-vivarcdi-new-tab-row]';
const MUTED_VARIABLE = '--vivarcdi-muted';

interface SecondaryReading {
  element: string | null;
  text: string;
  background: string;
  skin: SkinReading;
}

function readSecondary(driver: Driver): Promise<SecondaryReading> {
  const tabBar = quoteForJavaScriptSource(driver.selector('tabBar'));
  return driver.evaluate<SecondaryReading>(`(() => {
    const header = document.querySelector(${JSON.stringify(HEADER)});
    const row = document.querySelector(${JSON.stringify(NEW_TAB_ROW)});
    const visible = (element) => element !== null && element.getBoundingClientRect().height > 0;
    const element = visible(header) ? header : visible(row) ? row : null;
    return {
      element: element === null ? null : element === header ? ${JSON.stringify(HEADER)} : ${JSON.stringify(NEW_TAB_ROW)},
      text: element === null ? '' : getComputedStyle(element).color,
      background: getComputedStyle(document.querySelector(${tabBar})).backgroundColor,
      skin: ${skinExpression(driver)},
    };
  })()`);
}

/**
 * @param reading What the page returned.
 * @returns The color of the secondary text on screen and the color behind it.
 */
function secondaryColors(reading: SecondaryReading): { text: Rgba; background: Rgba } {
  const background = opaque(parseComputed(reading.background) ?? channelsOf(reading.skin.resolved.space));
  const computed = parseComputed(reading.text);
  if (computed !== null) {
    return { text: overBackground(computed, background), background };
  }
  const ink = channelsOf(reading.skin.resolved.ink);
  const space = channelsOf(reading.skin.resolved.space);
  const mix = (index: number): number => (ink[index] ?? 0) * MUTED_SHARE + (space[index] ?? 0) * (1 - MUTED_SHARE);
  return { text: [mix(0), mix(1), mix(2), 255], background };
}

const scenario: Scenario = {
  name: 'secondary text is readable with the vivaldi skin',
  spec: '120',
  run: async (driver) => {
    for (const theme of [LIGHT_THEME, DARK_THEME]) {
      await withTheme(driver, theme, () =>
        withStoredSkin(driver, storedSkinText(VIVALDI_SKIN), async () => {
          await waitForPalette(driver, VIVALDI_SKIN);
          const reading = await readSecondary(driver);
          if (reading.element === null) {
            throw new Error(`${theme}: the sidebar shows neither ${HEADER} nor ${NEW_TAB_ROW}`);
          }
          const { text, background } = secondaryColors(reading);
          const ratio = contrast(text, background);
          if (ratio < MIN_CONTRAST) {
            throw new Error(`${theme}: the secondary text of ${reading.element} is ${hex(text)} on ${hex(background)}, ${ratio.toFixed(2)}:1, under ${MIN_CONTRAST}:1 (computed ${MUTED_VARIABLE} color ${reading.text})`);
          }
        }),
      );
    }
  },
};

export default scenario;
