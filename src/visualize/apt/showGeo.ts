import type { PatternNode, Visualize } from 'imvisualizer';
import { inset, type Box } from '../shared/flat/box';
import { showPage } from '../shared/flat/flatView';
import { countOf } from '../shared/flat/format';
import type { Page } from '../shared/flat/page';
import { targetOf, type Target } from '../shared/target';
import { paletteColor } from '../shared/theme';

const batchTypes = { solid: 1, lines: 6 } as const;
const cellSize = 150;
const gap = 10;
const titleHeight = 24;

interface Batch {
  readonly target: Target;
  readonly type: number;
  readonly label: string;
  /** With the opacity last, as a canvas wants it. */
  readonly color: string;
  /** x and y of each corner: three for a triangle, two for a line. */
  readonly points: ArrayLike<number>;
}

interface Shape {
  readonly target: Target;
  readonly id: number;
  readonly batches: readonly Batch[];
  readonly bounds: Box;
}

function boundsOf(points: ArrayLike<number>): Box {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let index = 0; index + 1 < points.length; index += 2) {
    const [x = 0, y = 0] = [points[index], points[index + 1]];
    [left, right, top, bottom] = [Math.min(left, x), Math.max(right, x), Math.min(top, y), Math.max(bottom, y)];
  }
  return left > right ? { x: 0, y: 0, width: 0, height: 0 } : { x: left, y: top, width: right - left, height: bottom - top };
}

function readBatch(pointer: PatternNode): Batch {
  const batch = pointer.get('batch.*');
  const type = batch.get('type').number;
  const [argb, count] = [batch.get('colour').number, batch.get('count').number];
  const image = batch.find('fill.image')?.number;
  const isLines = type === batchTypes.lines;
  const name = isLines ? countOf(count, 'line') : countOf(count, 'triangle');
  const fill = image === undefined ? 'One colour' : `Image ${image}, not in this file`;
  return {
    target: targetOf(batch, pointer.path),
    type,
    label: `${name}\n${fill}\nColour ${batch.get('colour').displayValue}`,
    color: `#${((argb & 0xffffff) * 256 + (argb >>> 24)).toString(16).padStart(8, '0')}`,
    points: batch.get(isLines ? 'segments' : 'triangles').toNumbers(),
  };
}

function readShape(object: PatternNode): Shape {
  const batches = Array.from(object.get('batches').children, readBatch);
  const bounds = boundsOf(batches.flatMap(({ points }) => Array.from(points)));
  return { target: targetOf(object), id: object.get('id').number, batches, bounds };
}

/** Shows every shape in a geometry file in a cell of its own. */
export const showGeo: Visualize = (scene) => {
  const shapes = Array.from(scene.data.get('geo.objects').children, readShape);
  return showPage(scene, (page) => {
    const columns = Math.max(1, Math.floor((page.width - gap) / (cellSize + gap)));
    const columnWidth = (page.width - gap * 2) / columns;
    shapes.forEach((shape, index) => {
      const cell = {
        x: gap + (index % columns) * columnWidth,
        y: gap + Math.floor(index / columns) * (cellSize + titleHeight),
        width: columnWidth - gap,
        height: cellSize + titleHeight - gap,
      };
      drawShape(page, shape, cell);
    });
    return gap + Math.ceil(shapes.length / columns) * (cellSize + titleHeight);
  });
};

function drawShape(page: Page, { target, id, batches, bounds }: Shape, cell: Box): void {
  const { context, theme } = page;
  page.mark(
    target,
    cell,
    `Shape ${id}\n${countOf(batches.length, 'batch', 'batches')}\n${bounds.width.toFixed(0)} × ${bounds.height.toFixed(0)} pixels`,
  );
  if (page.isVisible(cell)) {
    page.fill(cell, theme.raised);
    page.text(`Shape ${id}`, cell.x + 8, cell.y + 13, { size: 12, color: theme.muted });
  }

  const drawingArea = inset({ ...cell, y: cell.y + titleHeight - 4, height: cell.height - titleHeight + 4 }, 10);
  const scale = Math.min(drawingArea.width / (bounds.width || 1), drawingArea.height / (bounds.height || 1));
  const placeX = (x: number): number => drawingArea.x + drawingArea.width / 2 + (x - bounds.x - bounds.width / 2) * scale;
  const placeY = (y: number): number => drawingArea.y + drawingArea.height / 2 + (y - bounds.y - bounds.height / 2) * scale;

  for (const { target: batchTarget, type, label, color, points } of batches) {
    const cornersPerPrimitive = type === batchTypes.lines ? 2 : 3;
    context.beginPath();
    for (let index = 0; index + 1 < points.length; index += 2) {
      const [x, y] = [placeX(points[index] ?? 0), placeY(points[index + 1] ?? 0)];
      if ((index / 2) % cornersPerPrimitive === 0) context.moveTo(x, y);
      else context.lineTo(x, y);
    }

    // The image of a textured batch is not in this file, so it gets a color that shows that it is there.
    const isTextured = type !== batchTypes.solid && type !== batchTypes.lines;
    if (type === batchTypes.lines) {
      context.strokeStyle = color;
      context.lineWidth = 1.5;
      context.stroke();
    } else {
      context.fillStyle = isTextured ? `${paletteColor(theme, 0)}99` : color;
      context.fill();
    }

    const area = boundsOf(points);
    const box = { x: placeX(area.x), y: placeY(area.y), width: area.width * scale, height: area.height * scale };
    page.mark(batchTarget, inset(box, -2), label, 3);
  }
}
