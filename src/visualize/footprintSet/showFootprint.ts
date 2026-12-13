import type { Visualize } from 'imvisualizer';
import type { Box } from '../shared/flat/box';
import { showPage } from '../shared/flat/flatView';
import { countOf } from '../shared/flat/format';
import type { Page } from '../shared/flat/page';
import { pathOf } from '../shared/target';
import { paletteColor, type Theme } from '../shared/theme';
import { readFootprint, type CellKind, type Footprint } from './footprint';

const margin = 12;
const headerHeight = 34;
const legendRowHeight = 24;

/** What the ground looks like, by surface type. */
const surfaceColors: readonly string[] = [
  '#8a8f98', '#4caf50', '#2f9bea', '#1f78c8', '#b9793f', '#a2622c', '#9aa3ad',
  '#d6cfe2', '#c5548f', '#e2c48d', '#8d8577', '#e8f3fa', '#eec25b', '#1552a0',
];

function colorOf(theme: Theme, { isBlocked, cost, surface, isSpot }: CellKind, isLevel: boolean): string {
  if (isSpot) return paletteColor(theme, 4);
  if (isLevel) return surfaceColors[surface] ?? '#8a8f98';
  if (isBlocked) return paletteColor(theme, 7);
  // The more it costs to walk there, the warmer.
  return paletteColor(theme, [2, 3, 1, 4][Math.min(3, cost ?? 0)] ?? 2);
}

/** A run of cells next to each other with the same kind. */
interface Run {
  readonly column: number;
  readonly row: number;
  readonly length: number;
  readonly kind: CellKind;
}

function findRuns({ width, height, cells, kinds }: Footprint): Run[] {
  const runs: Run[] = [];
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; ) {
      const kindIndex = cells[row * width + column] ?? 0;
      let endColumn = column + 1;
      while (endColumn < width && cells[row * width + endColumn] === kindIndex) endColumn++;

      const kind = kinds[kindIndex];
      if (kind) runs.push({ column, row, length: endColumn - column, kind });
      column = endColumn;
    }
  }
  return runs;
}

/** Shows the grid of a footprint from above, with a color for each kind of cell. */
export const showFootprint: Visualize = (scene) => {
  const footprint = readFootprint(scene.data.get('footprint'));
  const { width, height, isLevel, kinds, grid, bitsPerCell } = footprint;
  const runs = findRuns(footprint);
  const size = `${width} × ${height} cells · ${countOf(kinds.length, isLevel ? 'area' : 'band')}`;

  /** The cells of a byte that was chosen in the table or between the bytes. */
  const chosenCells = (): readonly number[] => {
    const node = scene.selection.hovered ?? scene.selection.selected;
    if (!node || node.size !== 1 || !pathOf(node).startsWith(`${pathOf(grid)}[`)) return [];
    const byteOffset = node.offset - grid.offset;
    return bitsPerCell === 8 ? [byteOffset] : [byteOffset * 2, byteOffset * 2 + 1];
  };

  return showPage(scene, (page) => {
    const { context, theme } = page;
    page.text(`${isLevel ? 'Level map' : 'Object'} · ${size}`, margin, headerHeight / 2 + 1, { bold: true });
    const legendWidth = Math.min(170, page.width * 0.3);
    const gridArea = {
      x: margin,
      y: headerHeight,
      width: page.width - legendWidth - margin * 3,
      height: page.height - headerHeight - margin,
    };
    const scale = Math.min(gridArea.width / width, gridArea.height / height);
    const left = gridArea.x + (gridArea.width - width * scale) / 2;
    const top = gridArea.y + (gridArea.height - height * scale) / 2;
    const gap = scale >= 6 ? 1 : 0;
    const anyActive = kinds.some(({ target }) => page.isActive(target));

    for (const { column, row, length, kind } of runs) {
      const box: Box = { x: left + column * scale, y: top + row * scale, width: length * scale, height: scale };
      context.fillStyle = colorOf(theme, kind, isLevel);
      context.globalAlpha = anyActive && !page.isActive(kind.target) ? 0.35 : 1;
      if (gap === 0) {
        context.fillRect(box.x, box.y, box.width + 0.3, box.height + 0.3);
      } else {
        for (let cell = 0; cell < length; cell++) {
          context.fillRect(box.x + cell * scale, box.y, scale - gap, scale - gap);
        }
      }
      context.globalAlpha = 1;
      page.areas.push({ target: kind.target, box, label: kind.label });
    }

    for (const cell of chosenCells()) {
      if (cell >= width * height) continue;
      page.outline({
        x: left + (cell % width) * scale - 1,
        y: top + Math.floor(cell / width) * scale - 1,
        width: scale + 1,
        height: scale + 1,
      }, 2, theme.text, 2);
    }
    const bottom = drawLegend(page, footprint, page.width - legendWidth - margin, headerHeight, legendWidth);
    return Math.max(page.height, bottom + margin);
  });
};

function drawLegend(page: Page, { kinds, isLevel }: Footprint, left: number, top: number, width: number): number {
  kinds.forEach((kind, index) => {
    const row = { x: left, y: top + index * legendRowHeight, width, height: legendRowHeight };
    if (page.isVisible(row)) {
      page.fill({ x: row.x + 6, y: row.y + 6, width: 12, height: 12 }, colorOf(page.theme, kind, isLevel), 3);
      page.text(`${index}  ${kind.name}`, row.x + 26, row.y + legendRowHeight / 2, { size: 12, maxWidth: width - 30 });
    }
    page.mark(kind.target, row, kind.label, 5);
  });
  return top + kinds.length * legendRowHeight;
}
