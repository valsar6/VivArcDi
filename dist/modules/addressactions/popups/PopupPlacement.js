const DEFAULT_GAP = 4;
const DEFAULT_MARGIN = 8;
const clamp = (value, low, high) => Math.max(low, Math.min(value, high));
class PopupPlacement {
  static compute(input) {
    const gap = input.gap ?? DEFAULT_GAP;
    const margin = input.margin ?? DEFAULT_MARGIN;
    const over = input.align === "over";
    const maxHeight = Math.max(0, input.window.height - 2 * margin);
    const height = Math.min(input.size.height, maxHeight);
    const width = Math.min(input.size.width, Math.max(0, input.window.width - 2 * margin));
    const below = input.window.height - margin - input.anchor.bottom - gap;
    const above = input.anchor.top - gap - margin;
    const flipped = !over && height > below && above > below;
    const wantedTop = over ? input.anchor.top : flipped ? input.anchor.top - gap - height : input.anchor.bottom + gap;
    const wantedLeft = input.side === "end" ? input.anchor.right - width : input.anchor.left;
    return {
      left: clamp(wantedLeft, margin, input.window.width - margin - width),
      top: clamp(wantedTop, margin, input.window.height - margin - height),
      maxHeight,
      flipped
    };
  }
}
export {
  DEFAULT_GAP,
  DEFAULT_MARGIN,
  PopupPlacement
};
