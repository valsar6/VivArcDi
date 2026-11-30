const POPUP_FLIP_ATTRIBUTE = "data-vivarcdi-popup-flip";
const POPUP_SIDE_ATTRIBUTE = "data-vivarcdi-popup-side";
const POPUP_TALL_ATTRIBUTE = "data-vivarcdi-popup-tall";
function markPlacement(node, flags, side) {
  node.toggleAttribute(POPUP_FLIP_ATTRIBUTE, flags?.flipped === true);
  node.toggleAttribute(POPUP_TALL_ATTRIBUTE, flags?.tall === true);
  if (side === "end") {
    node.setAttribute(POPUP_SIDE_ATTRIBUTE, "end");
  } else {
    node.removeAttribute(POPUP_SIDE_ATTRIBUTE);
  }
}
export {
  POPUP_FLIP_ATTRIBUTE,
  POPUP_SIDE_ATTRIBUTE,
  POPUP_TALL_ATTRIBUTE,
  markPlacement
};
