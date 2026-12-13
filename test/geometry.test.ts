import { describe, expect, it } from 'vitest';
import { containRect, placeRect, resizeRect, shelfLayout, snapToEdges, snapToGrid } from '../src/index';

const bounds = { width: 1000, height: 800 };

describe('geometry', () => {
  it('snaps to a grid', () => {
    expect(snapToGrid(23, 10)).toBe(20);
    expect(snapToGrid(26, 10)).toBe(30);
    expect(snapToGrid(23, 0)).toBe(23);
  });

  it('keeps a rect inside the bounds', () => {
    expect(containRect({ x: -50, y: 900, width: 200, height: 100 }, bounds)).toEqual({ x: 0, y: 700, width: 200, height: 100 });
    expect(containRect({ x: 50, y: 50, width: 2000, height: 100 }, bounds).x).toBe(0);
  });

  it('pulls a rect to close edges', () => {
    expect(snapToEdges({ x: 8, y: 300, width: 200, height: 100 }, bounds, 12)).toMatchObject({ x: 0, y: 300 });
    expect(snapToEdges({ x: 795, y: 695, width: 200, height: 100 }, bounds, 12)).toMatchObject({ x: 800, y: 700 });
    expect(snapToEdges({ x: 8, y: 8, width: 200, height: 100 }, bounds, 0)).toMatchObject({ x: 8, y: 8 });
  });

  it('resizes from each side and keeps the opposite side still', () => {
    const start = { x: 100, y: 100, width: 400, height: 300 };
    expect(resizeRect(start, 'se', 50, 20)).toEqual({ x: 100, y: 100, width: 450, height: 320 });
    expect(resizeRect(start, 'nw', 50, 20)).toEqual({ x: 150, y: 120, width: 350, height: 280 });
    expect(resizeRect(start, 'w', 500, 0, { minWidth: 200 })).toEqual({ x: 300, y: 100, width: 200, height: 300 });
    expect(resizeRect(start, 'e', 500, 0, { maxWidth: 600 }).width).toBe(600);
  });

  it('places named positions', () => {
    const size = { width: 200, height: 100 };
    expect(placeRect('center', size, bounds)).toEqual({ x: 400, y: 350 });
    expect(placeRect('top-left', size, bounds, 16)).toEqual({ x: 16, y: 16 });
    expect(placeRect('bottom-right', size, bounds, 16)).toEqual({ x: 784, y: 684 });
    expect(placeRect('top', size, bounds, 16)).toEqual({ x: 400, y: 16 });
    expect(placeRect('left', size, bounds, 16)).toEqual({ x: 16, y: 350 });
  });

  it('lays minimized panels out in rows that fit', () => {
    const item = { width: 220, minWidth: 150, height: 40, gap: 8 };
    const wide = shelfLayout(5, { width: 1000, height: 800 }, item);
    expect(wide[3]).toEqual({ left: 692, bottom: 8, width: 220 });
    expect(wide[4]).toEqual({ left: 8, bottom: 56, width: 220 });
    expect(shelfLayout(1, { width: 200, height: 800 }, item)[0]).toEqual({ left: 8, bottom: 8, width: 184 });
  });

  it('narrows and caps the rows when many panels are minimized on a small screen', () => {
    const item = { width: 220, minWidth: 150, height: 40, gap: 8 };
    const bounds = { width: 375, height: 740 };
    const slots = shelfLayout(19, bounds, item);
    for (const slot of slots) {
      expect(slot.left).toBeGreaterThanOrEqual(0);
      expect(slot.left + slot.width).toBeLessThanOrEqual(bounds.width);
      expect(slot.bottom + item.height).toBeLessThanOrEqual(bounds.height * 0.6);
    }
    expect(slots[0]!.width).toBeLessThan(220);
    expect(new Set(slots.map((slot) => slot.left)).size).toBe(2);
  });
});
