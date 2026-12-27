const WAVES_CHANNEL = "waves";
const WAVES_CHANGED = "waves-changed";
const CONFIRM_TEXT = "Your toolbar buttons match no wave. Choosing a wave replaces them; VivArcDi keeps a copy.";
const CONFIRM_LOSS_TEXT = "Choosing this wave replaces your toolbar buttons, and your latest changes to them are lost.";
function confirmTextOf(wave) {
  return wave.keepsCopy ? CONFIRM_TEXT : CONFIRM_LOSS_TEXT;
}
const CONFIRM_BUTTON = "Replace my buttons";
export {
  CONFIRM_BUTTON,
  CONFIRM_LOSS_TEXT,
  CONFIRM_TEXT,
  WAVES_CHANGED,
  WAVES_CHANNEL,
  confirmTextOf
};
