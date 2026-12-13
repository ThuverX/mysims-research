import type { Target } from '../target';
import type { Box } from './box';
import { inkOn, type Page } from './page';

/** A part of a bar, such as one member of a struct. */
export interface Segment {
  readonly target: Target;
  readonly size: number;
  readonly name: string;
  readonly detail?: string;
  readonly color: string;
  /** Shown while the mouse is on it. */
  readonly label: string;
}

/** Draws a bar that is divided by size. */
export function drawSegments(page: Page, segments: readonly Segment[], box: Box): void {
  const total = segments.reduce((sum, { size }) => sum + size, 0) || 1;
  let x = box.x;
  for (const { target, size, name, detail, color, label } of segments) {
    const width = (size / total) * box.width;
    const inner = { x, y: box.y, width: Math.max(1, width - 2), height: box.height };
    page.fill(inner, color, 5);
    const style = { color: inkOn(color), align: 'center', maxWidth: inner.width - 8 } as const;
    const [center, middle] = [inner.x + inner.width / 2, inner.y + inner.height / 2];
    if (inner.width > 26) {
      const hasDetail = detail !== undefined && inner.height >= 36;
      page.text(name, center, hasDetail ? middle - 8 : middle, { ...style, size: inner.height >= 36 ? 13 : 11, bold: inner.height >= 36 });
      if (hasDetail) page.text(detail, center, middle + 9, { ...style, size: 11 });
    }
    page.mark(target, inner, label, 5);
    x += width;
  }
}
