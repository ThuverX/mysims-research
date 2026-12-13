import type { Target } from '../target';
import type { Page } from './page';

export interface Column<Row> {
  readonly title: string;
  /** The part of the width that it gets, compared to the other columns. */
  readonly share: number;
  readonly text: (row: Row) => string;
  readonly code?: boolean;
  /** Draws a colored dot in front of the text. */
  readonly color?: (row: Row) => string | undefined;
}

export interface TableRow {
  readonly target: Target;
  /** Shown while the mouse is on the row. */
  readonly label?: string;
}

const margin = 12;
const headerHeight = 28;
const rowHeight = 24;

/** Draws rows below each other. Returns the position below the last one. */
export function drawTable<Row extends TableRow>(page: Page, columns: readonly Column<Row>[], rows: readonly Row[], top: number): number {
  const { theme } = page;
  const shares = columns.reduce((sum, { share }) => sum + share, 0);
  const width = page.width - margin * 2;
  const places = columns.map((column, index) => {
    const before = columns.slice(0, index).reduce((sum, { share }) => sum + share, 0);
    return { column, x: margin + (before / shares) * width, width: (column.share / shares) * width - 10 };
  });

  for (const { column, x, width: room } of places) {
    page.text(column.title, x, top + headerHeight / 2, { size: 12, color: theme.muted, maxWidth: room });
  }
  rows.forEach((row, index) => {
    const box = { x: margin - 6, y: top + headerHeight + index * rowHeight, width: width + 12, height: rowHeight };
    if (page.isVisible(box)) {
      if (index % 2 === 0) page.fill(box, `${theme.muted}14`, 4);
      for (const { column, x, width: room } of places) {
        const color = column.color?.(row);
        const indent = color ? 14 : 0;
        if (color) page.fill({ x, y: box.y + rowHeight / 2 - 4, width: 8, height: 8 }, color, 4);
        page.text(column.text(row), x + indent, box.y + rowHeight / 2, { size: 12, code: column.code ?? false, maxWidth: room - indent });
      }
    }
    page.mark(row.target, box, row.label, 4);
  });
  return top + headerHeight + rows.length * rowHeight + margin;
}
