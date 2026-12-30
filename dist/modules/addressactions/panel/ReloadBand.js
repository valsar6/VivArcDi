import { panelButton } from "./PanelMenu.js";
import { PANEL_TEXTS } from "./PanelTexts.js";
const BAND_ATTRIBUTE = "data-vivarcdi-reload-band";
const RELOAD_ATTRIBUTE = "data-vivarcdi-reload";
function reloadBand(document, reload) {
  const band = document.createElement("div");
  band.setAttribute(BAND_ATTRIBUTE, "");
  const text = document.createElement("span");
  text.textContent = PANEL_TEXTS.reloadToApply;
  const button = panelButton(document, PANEL_TEXTS.reload, () => {
    band.remove();
    reload();
  });
  button.setAttribute(RELOAD_ATTRIBUTE, "");
  button.textContent = PANEL_TEXTS.reload;
  band.append(text, button);
  return band;
}
export {
  reloadBand
};
