const WINDOW_COLORS_CHANNEL = "window-colors";
const READ_COLORS = "read";
const WINDOW_COLORS_CHANGED = "window-colors-changed";
const NAMES = ["space", "ink", "gradient", "highlight"];
function asWindowColors(value) {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const record = value;
  return NAMES.every((name) => typeof record[name] === "string") ? value : null;
}
export {
  READ_COLORS,
  WINDOW_COLORS_CHANGED,
  WINDOW_COLORS_CHANNEL,
  asWindowColors
};
