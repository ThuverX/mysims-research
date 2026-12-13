import type { Box } from './box';

/**
 * Divides a box between items, so that larger sizes get more room and every part is close to a square.
 * Returns a box for each size, in the same order. This is the "squarified" treemap.
 */
export function divide(sizes: readonly number[], box: Box): Box[] {
  const boxes: Box[] = sizes.map(() => ({ x: box.x, y: box.y, width: 0, height: 0 }));
  const order = sizes.map((_, index) => index).sort((a, b) => sizeAt(b) - sizeAt(a));
  function sizeAt(index: number): number {
    return Math.max(0, sizes[index] ?? 0);
  }

  let left = order.reduce((sum, index) => sum + sizeAt(index), 0);
  let room = box;
  let start = 0;
  while (start < order.length && left > 0 && room.width > 0 && room.height > 0) {
    const scale = (room.width * room.height) / left;
    const side = Math.min(room.width, room.height);

    // Adds items to the row for as long as that makes its parts more square.
    let [end, total, worst] = [start, 0, Infinity];
    const largest = sizeAt(order[start] ?? 0) * scale;
    while (end < order.length) {
      const size = sizeAt(order[end] ?? 0) * scale;
      const sum = total + size;
      const ratio = size > 0 ? Math.max((side * side * largest) / (sum * sum), (sum * sum) / (side * side * size)) : Infinity;
      if (ratio > worst || (size === 0 && end > start)) break;
      [end, total, worst] = [end + 1, sum, ratio];
    }

    const isWide = room.width >= room.height;
    const depth = total / side;
    let position = isWide ? room.y : room.x;
    for (const index of order.slice(start, end)) {
      const length = (sizeAt(index) * scale) / depth || 0;
      boxes[index] = isWide ? { x: room.x, y: position, width: depth, height: length } : { x: position, y: room.y, width: length, height: depth };
      position += length;
      left -= sizeAt(index);
    }
    room = isWide
      ? { ...room, x: room.x + depth, width: room.width - depth }
      : { ...room, y: room.y + depth, height: room.height - depth };
    start = end;
  }
  return boxes;
}
