import { HIDDEN_ATTRIBUTE } from '../../shared/tabs/HiddenAttribute.js';

export type Watcher = (target: Node, onChange: () => void) => () => void;

export interface StripWatchers {
  content: Watcher;
  size: Watcher;
  tree: Watcher;
}

const watchContent: Watcher = (target, onChange) => {
  const observer = new MutationObserver(onChange);
  observer.observe(target, { childList: true, subtree: true, attributes: true, attributeFilter: ['style', HIDDEN_ATTRIBUTE] });
  return () => observer.disconnect();
};

const watchSize: Watcher = (target, onChange) => {
  const observer = new ResizeObserver(onChange);
  observer.observe(target as Element);
  return () => observer.disconnect();
};

const watchTree: Watcher = (target, onChange) => {
  const observer = new MutationObserver(onChange);
  observer.observe(target, { childList: true, subtree: true });
  return () => observer.disconnect();
};

/**
 * The browser observers behind `StripOverflow`: the tabs inside the strip (nodes, inline styles and
 * the hidden mark, never classes, which hover, focus and activation change), the size of the strip,
 * and the nodes added or removed in the document, to follow a strip or a column that Vivaldi replaces.
 */
export const STRIP_WATCHERS: StripWatchers = { content: watchContent, size: watchSize, tree: watchTree };
