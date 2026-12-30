import { panelButton } from './PanelMenu.js';
import { PANEL_TEXTS } from './PanelTexts.js';

const BAND_ATTRIBUTE = 'data-vivarcdi-reload-band';
const RELOAD_ATTRIBUTE = 'data-vivarcdi-reload';

/**
 * The band that says the page still shows the old values, with the button that reloads it.
 *
 * @param document The document that creates it.
 * @param reload What the button does, after the band is gone.
 * @returns The band, not yet in the page.
 */
export function reloadBand(document: Document, reload: () => void): HTMLElement {
  const band = document.createElement('div');
  band.setAttribute(BAND_ATTRIBUTE, '');
  const text = document.createElement('span');
  text.textContent = PANEL_TEXTS.reloadToApply;
  const button = panelButton(document, PANEL_TEXTS.reload, () => {
    band.remove();
    reload();
  });
  button.setAttribute(RELOAD_ATTRIBUTE, '');
  button.textContent = PANEL_TEXTS.reload;
  band.append(text, button);
  return band;
}
