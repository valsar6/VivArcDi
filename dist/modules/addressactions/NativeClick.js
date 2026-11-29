const SEQUENCE = ["pointerdown", "mousedown", "pointerup", "mouseup", "click"];
const INIT = { bubbles: true, composed: true, cancelable: true, button: 0 };
function nativeClick(element) {
  for (const type of SEQUENCE) {
    const isPointer = type.startsWith("pointer");
    element.dispatchEvent(isPointer ? new PointerEvent(type, INIT) : new MouseEvent(type, INIT));
  }
}
export {
  nativeClick
};
