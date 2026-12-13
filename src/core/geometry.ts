import type { PanelPlacement, PanelRect, PanelSize, ResizeEdge, ResizeLimits } from './types';

export const DEFAULT_LIMITS = { minWidth: 200, minHeight: 80, maxWidth: Infinity, maxHeight: Infinity };

export function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max));
}

export function snapToGrid(value: number, grid: number): number {
  return grid > 0 ? Math.round(value / grid) * grid : value;
}

export function containRect(rect: PanelRect, bounds: PanelSize): PanelRect {
  return {
    ...rect,
    x: clamp(rect.x, 0, bounds.width - rect.width),
    y: clamp(rect.y, 0, bounds.height - rect.height)
  };
}

export function snapToEdges(rect: PanelRect, bounds: PanelSize, distance: number): PanelRect {
  if (distance <= 0) return rect;
  let { x, y } = rect;
  if (Math.abs(x) < distance) x = 0;
  else if (Math.abs(bounds.width - (x + rect.width)) < distance) x = bounds.width - rect.width;
  if (Math.abs(y) < distance) y = 0;
  else if (Math.abs(bounds.height - (y + rect.height)) < distance) y = bounds.height - rect.height;
  return { ...rect, x, y };
}

export function resizeRect(start: PanelRect, edge: ResizeEdge, dx: number, dy: number, limits: ResizeLimits = {}): PanelRect {
  const { minWidth, minHeight, maxWidth, maxHeight } = { ...DEFAULT_LIMITS, ...limits };
  const rect = { ...start };
  if (edge.includes('e')) rect.width = clamp(start.width + dx, minWidth, maxWidth);
  if (edge.includes('w')) {
    rect.width = clamp(start.width - dx, minWidth, maxWidth);
    rect.x = start.x + start.width - rect.width;
  }
  if (edge.includes('s')) rect.height = clamp(start.height + dy, minHeight, maxHeight);
  if (edge.includes('n')) {
    rect.height = clamp(start.height - dy, minHeight, maxHeight);
    rect.y = start.y + start.height - rect.height;
  }
  return rect;
}

export function placeRect(placement: PanelPlacement, size: PanelSize, bounds: PanelSize, margin = 16): { x: number; y: number } {
  const [vertical, horizontal] = placement === 'center' ? ['center', 'center'] : splitPlacement(placement);
  const x =
    horizontal === 'left' ? margin : horizontal === 'right' ? bounds.width - size.width - margin : (bounds.width - size.width) / 2;
  const y =
    vertical === 'top' ? margin : vertical === 'bottom' ? bounds.height - size.height - margin : (bounds.height - size.height) / 2;
  return { x: Math.round(Math.max(0, x)), y: Math.round(Math.max(0, y)) };
}

function splitPlacement(placement: Exclude<PanelPlacement, 'center'>): [string, string] {
  if (placement === 'left' || placement === 'right') return ['center', placement];
  const [vertical, horizontal = 'center'] = placement.split('-') as [string, string?];
  return [vertical, horizontal];
}

export interface ShelfSlot {
  left: number;
  bottom: number;
  width: number;
}

export interface ShelfItem {
  width: number;
  minWidth: number;
  height: number;
  gap: number;
}

export function shelfLayout(count: number, bounds: PanelSize, item: ShelfItem): ShelfSlot[] {
  const { gap, height } = item;
  if (bounds.width <= 0 || bounds.height <= 0) {
    return Array.from({ length: count }, (_, index) => ({ left: gap + index * (item.width + gap), bottom: gap, width: item.width }));
  }
  const available = Math.max(0, bounds.width - gap);
  const fits = (width: number) => Math.max(1, Math.floor(available / (width + gap)));
  const maxRows = Math.max(1, Math.floor((bounds.height * 0.6 - gap) / (height + gap)));
  let width = Math.max(0, Math.min(item.width, bounds.width - 2 * gap));
  let columns = fits(width);
  if (Math.ceil(count / columns) > maxRows) {
    const wanted = Math.ceil(count / maxRows);
    const minWidth = Math.min(item.minWidth, width);
    width = Math.max(minWidth, Math.min(width, Math.floor(available / wanted) - gap));
    columns = fits(width);
  }
  return Array.from({ length: count }, (_, index) => {
    const row = Math.min(Math.floor(index / columns), maxRows - 1);
    const column = Math.floor(index / columns) >= maxRows ? columns - 1 : index % columns;
    return { left: gap + column * (width + gap), bottom: gap + row * (height + gap), width };
  });
}
