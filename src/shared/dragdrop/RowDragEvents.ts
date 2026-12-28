export const ROW_DRAG_START = 'vivarcdi:row-drag-start';
export const ROW_DRAG_MOVE = 'vivarcdi:row-drag-move';
export const ROW_DRAG_RELEASE = 'vivarcdi:row-drag-release';
export const ROW_DRAG_END = 'vivarcdi:row-drag-end';

export interface RowDragDetail {
  readonly kind: 'link' | 'tile';
  /** Bookmark id of the link row, or of the Favorite. */
  readonly id: string;
  readonly x: number;
  readonly y: number;
}

export type RowDragEvent = CustomEvent<RowDragDetail>;
