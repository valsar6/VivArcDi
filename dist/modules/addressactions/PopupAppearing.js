import { isLeaving } from "./PopupLeaving.js";
const APPEARING_CLASS = "button-popup-appear";
const APPEARED_CLASS = "button-popup-appear-done";
const isAppearing = (popup) => {
  if (isLeaving(popup)) return false;
  if (popup.classList.contains(APPEARING_CLASS) && !popup.classList.contains(APPEARED_CLASS)) return true;
  const animations = typeof popup.getAnimations === "function" ? popup.getAnimations() : [];
  return animations.some((animation) => animation.playState === "running");
};
export {
  APPEARED_CLASS,
  APPEARING_CLASS,
  isAppearing
};
