const LEAVING_CLASSES = ["button-popup-exit", "button-popup-exit-active"];
const isLeaving = (popup) => LEAVING_CLASSES.some((name) => popup.classList.contains(name));
export {
  LEAVING_CLASSES,
  isLeaving
};
