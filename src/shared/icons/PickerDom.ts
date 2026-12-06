import type { LabelIcon as Icon } from '../../core/browser/LinkLabels.js';

export type PickerTab = 'emoji' | 'icons';

export type PickResult = { icon: Icon } | { reset: true } | { refresh: true };

export type Choose = (result: PickResult) => void;

export const PICKER_ATTRIBUTE = 'data-vivarcdi-picker';
export const HEADER_ATTRIBUTE = 'data-vivarcdi-picker-header';
export const PANE_ATTRIBUTE = 'data-vivarcdi-picker-pane';
export const BODY_ATTRIBUTE = 'data-vivarcdi-picker-body';
export const GRID_ATTRIBUTE = 'data-vivarcdi-picker-grid';
export const BAR_ATTRIBUTE = 'data-vivarcdi-picker-bar';
export const TAB_ATTRIBUTE = 'data-vivarcdi-picker-tab';
export const SEARCH_ATTRIBUTE = 'data-vivarcdi-picker-search';
export const CELL_ATTRIBUTE = 'data-vivarcdi-picker-cell';
export const CATEGORY_ATTRIBUTE = 'data-vivarcdi-picker-category';
export const RESET_ATTRIBUTE = 'data-vivarcdi-picker-reset';
export const TITLE_ATTRIBUTE = 'data-vivarcdi-picker-title';
export const REFRESH_ATTRIBUTE = 'data-vivarcdi-picker-refresh';


export function make(document: Document, tag: string, attributes: Record<string, string> = {}): HTMLElement {
  const element = document.createElement(tag);
  Object.entries(attributes).forEach(([name, value]) => element.setAttribute(name, value));
  return element;
}

export function button(document: Document, label: string, attributes: Record<string, string>, onClick: () => void): HTMLElement {
  const element = make(document, 'button', { type: 'button', 'aria-label': label, ...attributes });
  element.addEventListener('click', onClick);
  return element;
}
