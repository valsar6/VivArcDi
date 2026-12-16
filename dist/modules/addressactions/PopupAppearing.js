import { isLeaving } from "./PopupLeaving.js";
const APPEARING_CLASS = "button-popup-appear";
const APPEARED_CLASS = "button-popup-appear-done";
const isAppearing = (popup) => popup.classList.contains(APPEARING_CLASS) && !popup.classList.contains(APPEARED_CLASS) && !isLeaving(popup);
export {
  APPEARED_CLASS,
  APPEARING_CLASS,
  isAppearing
};
