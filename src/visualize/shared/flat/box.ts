/** A rectangle, in CSS pixels. */
export interface Box {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export const isInside = (box: Box, x: number, y: number): boolean =>
  x >= box.x && x < box.x + box.width && y >= box.y && y < box.y + box.height;

/** Makes a box smaller on all sides, or larger with a negative amount. */
export const inset = (box: Box, amount: number): Box => ({
  x: box.x + amount,
  y: box.y + amount,
  width: Math.max(0, box.width - amount * 2),
  height: Math.max(0, box.height - amount * 2),
});
